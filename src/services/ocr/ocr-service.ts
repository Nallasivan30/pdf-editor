import { execFile } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { createWorker } from "tesseract.js";

const execFileAsync = promisify(execFile);

export interface OcrPageOutput {
  pageNumber: number;
  text: string;
  confidence: number;
  words: { text: string; confidence: number; bbox: { x0: number; y0: number; x1: number; y1: number } }[];
}

export async function runServerPdfOcr(
  bytes: Uint8Array,
  language = "eng",
  maxPages = 15
): Promise<{ pages: OcrPageOutput[]; totalPages: number }> {
  const workDir = mkdtempSync(join(tmpdir(), "foliopdf-ocr-"));
  const inPath = join(workDir, "input.pdf");

  try {
    writeFileSync(inPath, bytes);
    await execFileAsync(
      "pdftoppm",
      ["-png", "-r", "200", "-f", "1", "-l", String(maxPages), inPath, join(workDir, "page")],
      { timeout: 60_000 }
    );

    const imageFiles = readdirSync(workDir)
      .filter((f) => f.startsWith("page-") && f.endsWith(".png"))
      .sort();

    const worker = await createWorker(language);
    const pages: OcrPageOutput[] = [];

    try {
      for (let i = 0; i < imageFiles.length; i++) {
        const imgBuf = readFileSync(join(workDir, imageFiles[i]!));
        const { data } = await worker.recognize(imgBuf);
        const words = (data.blocks ?? [])
          .flatMap((b) => b.paragraphs)
          .flatMap((p) => p.lines)
          .flatMap((l) => l.words)
          .map((w) => ({
            text: w.text,
            confidence: Math.round(w.confidence),
            bbox: w.bbox,
          }));

        pages.push({
          pageNumber: i + 1,
          text: data.text.trim(),
          confidence: Math.round(data.confidence),
          words,
        });
      }
    } finally {
      await worker.terminate();
    }

    return { pages, totalPages: imageFiles.length };
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}
