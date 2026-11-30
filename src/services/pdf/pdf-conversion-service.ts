import { execFile } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { PDFDocument } from "@cantoo/pdf-lib";
import JSZip from "jszip";
import sharp from "sharp";
import { Document, HeadingLevel, Packer, PageBreak, Paragraph, TextRun } from "docx";
import ExcelJS from "exceljs";
import PptxGenJS from "pptxgenjs";
import { extractServerPdfText } from "@/services/pdf/pdf-text-server-service";

const execFileAsync = promisify(execFile);

export type ConversionMode =
  | "pdf-to-txt"
  | "pdf-to-jpg"
  | "pdf-to-png"
  | "images-to-pdf"
  | "pdf-to-docx"
  | "pdf-to-xlsx"
  | "pdf-to-pptx"
  | "office-to-pdf";

export interface ImageToPdfOptions {
  pageSize: "a4" | "letter" | "fit";
  orientation: "portrait" | "landscape";
  marginPt: number;
  scaleMode: "contain" | "fill";
}

export interface ConversionResult {
  bytes: Uint8Array;
  mimeType: string;
  fileName: string;
  notes: string;
}

export async function convertPdfToTxt(bytes: Uint8Array, baseName: string): Promise<ConversionResult> {
  const pages = await extractServerPdfText(bytes);
  const content = pages
    .map((p) => `=== Page ${p.pageNumber} ===\n${p.text}`)
    .join("\n\n");
  return {
    bytes: new TextEncoder().encode(content),
    mimeType: "text/plain; charset=utf-8",
    fileName: `${baseName.replace(/\.pdf$/i, "")}.txt`,
    notes: "Extracted native PDF text layer. Scanned image pages require OCR first.",
  };
}

export async function convertPdfToImages(
  bytes: Uint8Array,
  format: "jpg" | "png",
  baseName: string,
  dpi = 150
): Promise<ConversionResult> {
  const workDir = mkdtempSync(join(tmpdir(), "foliopdf-img-"));
  const inPath = join(workDir, "input.pdf");
  const cleanBase = baseName.replace(/\.pdf$/i, "");

  try {
    writeFileSync(inPath, bytes);
    await execFileAsync(
      "pdftoppm",
      [format === "jpg" ? "-jpeg" : "-png", "-r", String(dpi), inPath, join(workDir, "page")],
      { timeout: 60_000 }
    );

    const ext = format === "jpg" ? ".jpg" : ".png";
    const files = readdirSync(workDir)
      .filter((f) => f.startsWith("page-") && f.endsWith(ext))
      .sort();

    if (files.length === 0) {
      throw new Error("No page images were generated.");
    }

    if (files.length === 1) {
      const single = new Uint8Array(readFileSync(join(workDir, files[0]!)));
      return {
        bytes: single,
        mimeType: format === "jpg" ? "image/jpeg" : "image/png",
        fileName: `${cleanBase}-page-1${ext}`,
        notes: `Rendered at ${dpi} DPI.`,
      };
    }

    const zip = new JSZip();
    for (const file of files) {
      zip.file(file, readFileSync(join(workDir, file)));
    }
    const zipBytes = await zip.generateAsync({ type: "uint8array" });
    return {
      bytes: zipBytes,
      mimeType: "application/zip",
      fileName: `${cleanBase}-${format}-pages.zip`,
      notes: `Rendered ${files.length} pages at ${dpi} DPI into ZIP archive.`,
    };
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}

export async function convertImagesToPdf(
  images: { bytes: Uint8Array; name: string }[],
  options: ImageToPdfOptions
): Promise<ConversionResult> {
  if (images.length === 0) throw new Error("Upload at least one image.");

  const outDoc = await PDFDocument.create();
  outDoc.setProducer("FolioPDF Image-to-PDF Converter");

  const sizes = {
    a4: { w: 595.28, h: 841.89 },
    letter: { w: 612, h: 792 },
  };

  for (const img of images) {
    const meta = await sharp(img.bytes).metadata();
    const isJpeg = meta.format === "jpeg";
    const normalizedBuf = isJpeg
      ? img.bytes
      : new Uint8Array(await sharp(img.bytes).png().toBuffer());

    const embedded = isJpeg
      ? await outDoc.embedJpg(normalizedBuf)
      : await outDoc.embedPng(normalizedBuf);

    const imgW = embedded.width;
    const imgH = embedded.height;

    let pageW = imgW;
    let pageH = imgH;
    if (options.pageSize !== "fit") {
      const base = sizes[options.pageSize];
      pageW = options.orientation === "landscape" ? base.h : base.w;
      pageH = options.orientation === "landscape" ? base.w : base.h;
    }

    const page = outDoc.addPage([pageW, pageH]);
    const margin = options.pageSize === "fit" ? 0 : Math.max(0, options.marginPt);
    const availW = Math.max(20, pageW - margin * 2);
    const availH = Math.max(20, pageH - margin * 2);

    const ratio =
      options.scaleMode === "fill"
        ? Math.max(availW / imgW, availH / imgH)
        : Math.min(availW / imgW, availH / imgH);

    const drawW = imgW * ratio;
    const drawH = imgH * ratio;
    const x = (pageW - drawW) / 2;
    const y = (pageH - drawH) / 2;

    page.drawImage(embedded, { x, y, width: drawW, height: drawH });
  }

  const bytes = await outDoc.save();
  return {
    bytes,
    mimeType: "application/pdf",
    fileName: "images-combined.pdf",
    notes: `Combined ${images.length} image(s) into PDF.`,
  };
}

export async function convertPdfToDocx(bytes: Uint8Array, baseName: string): Promise<ConversionResult> {
  const pages = await extractServerPdfText(bytes);
  const children: Paragraph[] = [];

  pages.forEach((pg, idx) => {
    children.push(
      new Paragraph({
        text: `Page ${pg.pageNumber}`,
        heading: HeadingLevel.HEADING_2,
      })
    );
    if (pg.lines.length === 0) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({
              text: "[No selectable text detected on this page — run OCR first for scanned content]",
              italics: true,
            }),
          ],
        })
      );
    } else {
      for (const line of pg.lines) {
        children.push(new Paragraph({ children: [new TextRun(line.text)] }));
      }
    }
    if (idx < pages.length - 1) {
      children.push(new Paragraph({ children: [new PageBreak()] }));
    }
  });

  const doc = new Document({ sections: [{ children }] });
  const buf = await Packer.toBuffer(doc);
  return {
    bytes: new Uint8Array(buf),
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    fileName: `${baseName.replace(/\.pdf$/i, "")}.docx`,
    notes:
      "Reconstructs paragraphs and page breaks from native PDF text. Complex multi-column graphics and vector layouts are simplified.",
  };
}

export async function convertPdfToXlsx(bytes: Uint8Array, baseName: string): Promise<ConversionResult> {
  const pages = await extractServerPdfText(bytes);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "FolioPDF";

  for (const pg of pages) {
    const sheet = workbook.addWorksheet(`Page ${pg.pageNumber}`);
    for (const line of pg.lines) {
      // Split line items into columns whenever horizontal gap > 18pt
      const cells: string[] = [];
      let currentCell = "";
      let prevEndX = -Infinity;
      for (const item of line.items) {
        if (prevEndX > -Infinity && item.x - prevEndX > 18) {
          cells.push(currentCell.trim());
          currentCell = item.str;
        } else {
          currentCell = currentCell ? `${currentCell} ${item.str}` : item.str;
        }
        prevEndX = item.x + item.width;
      }
      if (currentCell.trim()) cells.push(currentCell.trim());
      if (cells.length > 0) sheet.addRow(cells);
    }
  }

  const arr = await workbook.xlsx.writeBuffer();
  return {
    bytes: new Uint8Array(arr as ArrayBuffer),
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    fileName: `${baseName.replace(/\.pdf$/i, "")}.xlsx`,
    notes:
      "Tables are inferred from horizontal text-item spacing per line. Merged or borderless cells may require manual column cleanup.",
  };
}

export async function convertPdfToPptx(bytes: Uint8Array, baseName: string): Promise<ConversionResult> {
  const pages = await extractServerPdfText(bytes);
  const pptx = new PptxGenJS();

  for (const pg of pages) {
    const slide = pptx.addSlide();
    const isLandscape = pg.width >= pg.height;
    if (pg.text.trim()) {
      slide.addText(pg.text, {
        x: 0.5,
        y: 0.5,
        w: isLandscape ? 9 : 8.5,
        h: 4.5,
        fontSize: 12,
        color: "1E293B",
        valign: "top",
      });
    } else {
      slide.addText(`Page ${pg.pageNumber} (No selectable text detected)`, {
        x: 0.8,
        y: 2.2,
        w: 8,
        h: 1,
        fontSize: 14,
        color: "64748B",
      });
    }
  }

  const out = (await pptx.write({ outputType: "uint8array" })) as Uint8Array;
  return {
    bytes: out,
    mimeType: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    fileName: `${baseName.replace(/\.pdf$/i, "")}.pptx`,
    notes:
      "Generates editable slide text boxes from extracted PDF text per page. Complex vector illustrations are omitted.",
  };
}

export async function convertOfficeToPdf(
  inputBytes: Uint8Array,
  originalName: string
): Promise<ConversionResult> {
  const workDir = mkdtempSync(join(tmpdir(), "foliopdf-office-"));
  const safeInput = originalName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const inPath = join(workDir, safeInput);

  try {
    writeFileSync(inPath, inputBytes);
    await execFileAsync(
      "libreoffice",
      ["--headless", "--convert-to", "pdf", "--outdir", workDir, inPath],
      { timeout: 60_000 }
    );

    const pdfFile = readdirSync(workDir).find((f) => f.toLowerCase().endsWith(".pdf"));
    if (!pdfFile) {
      throw new Error("LibreOffice did not produce a PDF file.");
    }

    const outBytes = new Uint8Array(readFileSync(join(workDir, pdfFile)));
    return {
      bytes: outBytes,
      mimeType: "application/pdf",
      fileName: safeInput.replace(/\.[^.]+$/, "") + ".pdf",
      notes: "Converted via headless LibreOffice rendering engine.",
    };
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}
