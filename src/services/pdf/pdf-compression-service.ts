import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { PDFDocument } from "@cantoo/pdf-lib";

const execFileAsync = promisify(execFile);

export type CompressionPreset = "screen" | "ebook" | "printer";

export interface CompressResult {
  bytes: Uint8Array;
  originalSize: number;
  compressedSize: number;
  reductionPercent: number;
  engine: "ghostscript" | "pdf-lib-fallback";
}

export async function compressPdf(
  inputBytes: Uint8Array,
  preset: CompressionPreset = "ebook"
): Promise<CompressResult> {
  const originalSize = inputBytes.byteLength;
  const workDir = mkdtempSync(join(tmpdir(), "foliopdf-cmp-"));
  const inPath = join(workDir, "input.pdf");
  const outPath = join(workDir, "output.pdf");

  try {
    writeFileSync(inPath, inputBytes);
    const gsSetting =
      preset === "screen" ? "/screen" : preset === "printer" ? "/printer" : "/ebook";

    await execFileAsync(
      "gs",
      [
        "-sDEVICE=pdfwrite",
        "-dCompatibilityLevel=1.4",
        `-dPDFSETTINGS=${gsSetting}`,
        "-dNOPAUSE",
        "-dQUIET",
        "-dBATCH",
        `-sOutputFile=${outPath}`,
        inPath,
      ],
      { timeout: 60_000 }
    );

    const outBytes = new Uint8Array(readFileSync(outPath));
    // Verify compressed PDF is valid
    await PDFDocument.load(outBytes);
    const finalBytes = outBytes.byteLength <= originalSize ? outBytes : inputBytes;
    const reductionPercent = Math.max(
      0,
      Math.round(((originalSize - finalBytes.byteLength) / Math.max(1, originalSize)) * 100)
    );

    return {
      bytes: finalBytes,
      originalSize,
      compressedSize: finalBytes.byteLength,
      reductionPercent,
      engine: "ghostscript",
    };
  } catch {
    // Structural re-save fallback via @cantoo/pdf-lib
    const doc = await PDFDocument.load(inputBytes);
    const outBytes = await doc.save({ useObjectStreams: true });
    const finalBytes = outBytes.byteLength <= originalSize ? outBytes : inputBytes;
    const reductionPercent = Math.max(
      0,
      Math.round(((originalSize - finalBytes.byteLength) / Math.max(1, originalSize)) * 100)
    );
    return {
      bytes: finalBytes,
      originalSize,
      compressedSize: finalBytes.byteLength,
      reductionPercent,
      engine: "pdf-lib-fallback",
    };
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}
