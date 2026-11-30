import { PDFDocument } from "@cantoo/pdf-lib";

export interface MergeInputItem {
  bytes: Uint8Array;
  fileName: string;
  pageIndices?: number[]; // 0-based optional subset
}

export interface MergeResult {
  bytes: Uint8Array;
  totalPages: number;
  sourceCount: number;
}

export async function mergePdfs(items: MergeInputItem[]): Promise<MergeResult> {
  if (items.length < 2) {
    throw new Error("At least two PDF files are required to merge.");
  }

  const outDoc = await PDFDocument.create();
  outDoc.setProducer("FolioPDF Merge Service");

  for (const item of items) {
    const src = await PDFDocument.load(item.bytes, { ignoreEncryption: false });
    const count = src.getPageCount();
    const indices =
      item.pageIndices && item.pageIndices.length > 0
        ? item.pageIndices.filter((idx) => idx >= 0 && idx < count)
        : Array.from({ length: count }, (_, i) => i);

    if (indices.length === 0) continue;
    const copied = await outDoc.copyPages(src, indices);
    for (const page of copied) {
      outDoc.addPage(page);
    }
  }

  if (outDoc.getPageCount() === 0) {
    throw new Error("No valid pages selected for merging.");
  }

  const bytes = await outDoc.save();
  // Verify output parses cleanly
  const check = await PDFDocument.load(bytes);
  return {
    bytes,
    totalPages: check.getPageCount(),
    sourceCount: items.length,
  };
}
