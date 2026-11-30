import { resolve } from "node:path";
import type { TextItem } from "pdfjs-dist/types/src/display/api";

export interface ServerExtractedLine {
  y: number;
  items: { x: number; str: string; width: number }[];
  text: string;
}

export interface ServerExtractedPage {
  pageNumber: number;
  width: number;
  height: number;
  text: string;
  lines: ServerExtractedLine[];
  likelyScanned: boolean;
}

export async function extractServerPdfText(bytes: Uint8Array): Promise<ServerExtractedPage[]> {
  // Import legacy build for Node.js runtime without browser DOM requirements
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const standardFontDataUrl = resolve("node_modules/pdfjs-dist/standard_fonts") + "/";
  const cMapUrl = resolve("node_modules/pdfjs-dist/cmaps") + "/";

  const doc = await pdfjs.getDocument({
    data: new Uint8Array(bytes),
    useWorkerFetch: false,
    standardFontDataUrl,
    cMapUrl,
    cMapPacked: true,
  }).promise;

  const pages: ServerExtractedPage[] = [];

  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const vp = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();

    const rawItems: { x: number; y: number; str: string; width: number }[] = [];
    for (const entry of content.items) {
      if (!("str" in entry)) continue;
      const item = entry as TextItem;
      if (!item.str) continue;
      const tx = item.transform[4] ?? 0;
      const ty = item.transform[5] ?? 0;
      rawItems.push({
        x: tx,
        y: vp.height - ty,
        str: item.str,
        width: item.width,
      });
    }

    // Group items into visual lines by Y proximity (4pt tolerance)
    rawItems.sort((a, b) => a.y - b.y || a.x - b.x);
    const lines: ServerExtractedLine[] = [];
    for (const item of rawItems) {
      const last = lines[lines.length - 1];
      if (last && Math.abs(last.y - item.y) <= 5) {
        last.items.push({ x: item.x, str: item.str, width: item.width });
      } else {
        lines.push({
          y: item.y,
          items: [{ x: item.x, str: item.str, width: item.width }],
          text: "",
        });
      }
    }

    for (const line of lines) {
      line.items.sort((a, b) => a.x - b.x);
      line.text = line.items.map((i) => i.str).join(" ").replace(/\s+/g, " ").trim();
    }

    const fullText = lines.map((l) => l.text).filter(Boolean).join("\n");
    pages.push({
      pageNumber: p,
      width: vp.width,
      height: vp.height,
      text: fullText,
      lines,
      likelyScanned: fullText.replace(/\s+/g, "").length < 12,
    });
  }

  await doc.cleanup();
  return pages;
}
