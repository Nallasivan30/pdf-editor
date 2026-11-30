import { PDFDocument } from "@cantoo/pdf-lib";
import JSZip from "jszip";

export function parsePageRanges(rangeStr: string, totalPages: number): number[][] {
  const parts = rangeStr
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length === 0) {
    throw new Error("Please specify at least one page number or range (e.g. 1-3, 5).");
  }

  const groups: number[][] = [];
  for (const part of parts) {
    if (part.includes("-")) {
      const [startStr, endStr] = part.split("-").map((s) => s.trim());
      const start = Number(startStr);
      const end = Number(endStr);
      if (
        Number.isNaN(start) ||
        Number.isNaN(end) ||
        start < 1 ||
        end > totalPages ||
        start > end
      ) {
        throw new Error(`Invalid page range "${part}" for a ${totalPages}-page PDF.`);
      }
      const indices: number[] = [];
      for (let p = start; p <= end; p++) indices.push(p - 1);
      groups.push(indices);
    } else {
      const num = Number(part);
      if (Number.isNaN(num) || num < 1 || num > totalPages) {
        throw new Error(`Invalid page number "${part}" for a ${totalPages}-page PDF.`);
      }
      groups.push([num - 1]);
    }
  }
  return groups;
}

export interface SplitOptions {
  bytes: Uint8Array;
  mode: "ranges" | "every-n" | "extract";
  ranges?: string;
  everyN?: number;
  baseName?: string;
}

export interface SplitResult {
  isZip: boolean;
  bytes: Uint8Array;
  fileName: string;
  partCount: number;
}

export async function splitPdf(options: SplitOptions): Promise<SplitResult> {
  const srcDoc = await PDFDocument.load(options.bytes, { ignoreEncryption: false });
  const totalPages = srcDoc.getPageCount();
  const baseName = (options.baseName || "document").replace(/\.pdf$/i, "");

  let groups: number[][] = [];

  if (options.mode === "every-n") {
    const step = Math.max(1, Math.floor(options.everyN || 1));
    for (let i = 0; i < totalPages; i += step) {
      const chunk: number[] = [];
      for (let j = i; j < Math.min(totalPages, i + step); j++) chunk.push(j);
      groups.push(chunk);
    }
  } else if (options.mode === "extract") {
    const parsed = parsePageRanges(options.ranges || "1", totalPages);
    const flat = Array.from(new Set(parsed.flat())).sort((a, b) => a - b);
    groups = [flat];
  } else {
    groups = parsePageRanges(options.ranges || `1-${totalPages}`, totalPages);
  }

  if (groups.length === 1) {
    const out = await PDFDocument.create();
    const copied = await out.copyPages(srcDoc, groups[0]!);
    for (const p of copied) out.addPage(p);
    const bytes = await out.save();
    return {
      isZip: false,
      bytes,
      fileName: `${baseName}-split.pdf`,
      partCount: 1,
    };
  }

  const zip = new JSZip();
  for (let i = 0; i < groups.length; i++) {
    const out = await PDFDocument.create();
    const copied = await out.copyPages(srcDoc, groups[i]!);
    for (const p of copied) out.addPage(p);
    const partBytes = await out.save();
    zip.file(`${baseName}-part-${i + 1}.pdf`, partBytes);
  }

  const zipBytes = await zip.generateAsync({ type: "uint8array" });
  return {
    isZip: true,
    bytes: zipBytes,
    fileName: `${baseName}-split-parts.zip`,
    partCount: groups.length,
  };
}
