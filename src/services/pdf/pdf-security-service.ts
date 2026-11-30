import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { PDFDocument } from "@cantoo/pdf-lib";

const execFileAsync = promisify(execFile);

export async function protectPdfWithPassword(
  bytes: Uint8Array,
  options: {
    userPassword: string;
    ownerPassword?: string;
    allowPrinting?: boolean;
    allowModifying?: boolean;
    allowCopying?: boolean;
  }
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes);
  await doc.encrypt({
    userPassword: options.userPassword,
    ownerPassword: options.ownerPassword || options.userPassword,
    permissions: {
      printing: options.allowPrinting === false ? undefined : "highResolution",
      modifying: Boolean(options.allowModifying),
      copying: Boolean(options.allowCopying),
      annotating: Boolean(options.allowModifying),
      fillingForms: true,
      contentAccessibility: true,
      documentAssembly: Boolean(options.allowModifying),
    },
  });
  return doc.save();
}

export async function unlockPdfWithPassword(
  bytes: Uint8Array,
  password: string
): Promise<Uint8Array> {
  const srcDoc = await PDFDocument.load(bytes, { password });
  // Copy all pages into a fresh unencrypted document so the Encrypt dictionary is removed
  const outDoc = await PDFDocument.create();
  const indices = Array.from({ length: srcDoc.getPageCount() }, (_, i) => i);
  const copied = await outDoc.copyPages(srcDoc, indices);
  for (const page of copied) {
    outDoc.addPage(page);
  }
  return outDoc.save();
}

export async function stripPdfMetadata(bytes: Uint8Array): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes);
  doc.setTitle("");
  doc.setAuthor("");
  doc.setSubject("");
  doc.setKeywords([]);
  doc.setCreator("");
  doc.setProducer("");
  return doc.save();
}

export async function flattenPdf(bytes: Uint8Array): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes);
  try {
    doc.getForm().flatten();
  } catch {
    // No AcroForm present; proceed cleanly
  }
  return doc.save();
}

export async function repairOrWebOptimizePdf(
  bytes: Uint8Array,
  mode: "repair" | "web"
): Promise<Uint8Array> {
  const workDir = mkdtempSync(join(tmpdir(), `foliopdf-${mode}-`));
  const inPath = join(workDir, "in.pdf");
  const outPath = join(workDir, "out.pdf");

  try {
    writeFileSync(inPath, bytes);
    const args = [
      "-sDEVICE=pdfwrite",
      "-dCompatibilityLevel=1.5",
      "-dNOPAUSE",
      "-dQUIET",
      "-dBATCH",
      ...(mode === "web" ? ["-dFastWebView=true"] : []),
      `-sOutputFile=${outPath}`,
      inPath,
    ];
    await execFileAsync("gs", args, { timeout: 60_000 });
    const result = new Uint8Array(readFileSync(outPath));
    await PDFDocument.load(result);
    return result;
  } catch {
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
    return doc.save({ useObjectStreams: true });
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}
