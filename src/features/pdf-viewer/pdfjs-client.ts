"use client";

import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";
import type { ExtractedPageText, ExtractedTextItem, OutlineNode, SearchMatch } from "@/types/editor";
import { pdfJsTransformToNormalizedRect } from "@/lib/pdf/coordinates";
import { uid } from "@/lib/utils";

let pdfjsPromise: Promise<typeof import("pdfjs-dist/legacy/build/pdf.mjs")> | null = null;

export async function getPdfJs() {
  if (!pdfjsPromise) {
    // Use legacy build for full compatibility with Firefox ESR and Safari
    pdfjsPromise = import("pdfjs-dist/legacy/build/pdf.mjs").then((pdfjs) => {
      if (typeof window !== "undefined" && !pdfjs.GlobalWorkerOptions.workerSrc) {
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs?v=legacy6";
      }
      return pdfjs;
    });
  }
  return pdfjsPromise;
}

export async function openPdfJsDocument(bytes: Uint8Array, password?: string): Promise<PDFDocumentProxy> {
  const pdfjs = await getPdfJs();
  // Pass a copy so PDF.js worker transfer doesn't detach caller's buffer
  const copy = new Uint8Array(bytes);
  const task = pdfjs.getDocument({
    data: copy,
    password,
    useWorkerFetch: false,
    standardFontDataUrl: "/pdfjs/standard_fonts/",
    cMapUrl: "/pdfjs/cmaps/",
    cMapPacked: true,
  });
  return task.promise;
}

export async function extractDocumentOutline(doc: PDFDocumentProxy): Promise<OutlineNode[]> {
  try {
    const raw = await doc.getOutline();
    if (!raw || raw.length === 0) return [];

    const resolveNode = async (node: {
      title: string;
      dest: string | unknown[] | null;
      items?: unknown[];
    }): Promise<OutlineNode> => {
      let pageNumber: number | null = null;
      try {
        let destArray = node.dest;
        if (typeof destArray === "string") {
          destArray = await doc.getDestination(destArray);
        }
        if (Array.isArray(destArray) && destArray[0]) {
          const ref = destArray[0] as Parameters<PDFDocumentProxy["getPageIndex"]>[0];
          const idx = await doc.getPageIndex(ref);
          pageNumber = idx + 1;
        }
      } catch {
        pageNumber = null;
      }

      const children = Array.isArray(node.items)
        ? await Promise.all(
            (node.items as typeof raw).map((child) => resolveNode(child))
          )
        : [];

      return {
        title: node.title || "Untitled Bookmark",
        pageNumber,
        items: children,
      };
    };

    return await Promise.all(raw.map((item) => resolveNode(item)));
  } catch {
    return [];
  }
}

function classifyTextEditability(str: string, fontName: string): {
  nativeEditable: boolean;
  reason: string;
} {
  if (!str.trim()) {
    return { nativeEditable: false, reason: "Whitespace item" };
  }
  // Check if characters are within basic WinAnsi/Latin-1 printable range
  const hasNonLatin1 = /[^\u0020-\u00ff]/.test(str);
  if (hasNonLatin1) {
    return {
      nativeEditable: false,
      reason: "Unicode/CID glyph outside WinAnsi — use Overlay Edit",
    };
  }
  // Standard PDF fonts or non-subset fonts can often be replaced cleanly
  const isSubset = /^[A-Z]{6}\+/.test(fontName);
  if (isSubset) {
    return {
      nativeEditable: true,
      reason: "Subset font detected — stream replacement supported for existing glyphs; Overlay recommended if adding new characters",
    };
  }
  return {
    nativeEditable: true,
    reason: "Native text stream editing supported",
  };
}

export async function extractPageTextContent(
  page: PDFPageProxy,
  pageNumber: number
): Promise<ExtractedPageText> {
  const viewport = page.getViewport({ scale: 1 });
  const textContent = await page.getTextContent();
  const styles = (textContent.styles ?? {}) as Record<string, { fontFamily?: string }>;

  const items: ExtractedTextItem[] = [];
  const lines: string[] = [];
  let currentLine = "";

  for (const raw of textContent.items) {
    if (!("str" in raw)) continue;
    const item = raw as {
      str: string;
      dir: string;
      width: number;
      height: number;
      transform: number[];
      fontName: string;
      hasEOL?: boolean;
    };

    const rect = pdfJsTransformToNormalizedRect(
      item.transform,
      item.width,
      item.height,
      viewport.width,
      viewport.height
    );
    const fontScale = Math.hypot(item.transform[0] ?? 0, item.transform[1] ?? 0) || 12;
    const visualPt = item.height > 0 ? Math.min(fontScale, item.height * 1.1) : fontScale;
    const clampedFontPt = Math.max(6, Math.min(72, Math.round(visualPt * 10) / 10));
    const fontLabel = styles[item.fontName]?.fontFamily || item.fontName || "Helvetica";
    const { nativeEditable, reason } = classifyTextEditability(item.str, fontLabel);

    items.push({
      id: uid("txt"),
      pageNumber,
      str: item.str,
      x: rect.x,
      y: rect.y,
      width: rect.width,
      height: rect.height,
      fontName: fontLabel,
      fontSizePt: clampedFontPt,
      dir: item.dir === "rtl" ? "rtl" : item.dir === "ttb" ? "ttb" : "ltr",
      nativeEditable,
      editabilityReason: reason,
    });

    currentLine += item.str;
    if (item.hasEOL) {
      lines.push(currentLine.trimEnd());
      currentLine = "";
    } else if (item.str && !item.str.endsWith(" ")) {
      currentLine += " ";
    }
  }
  if (currentLine.trim()) lines.push(currentLine.trimEnd());

  const fullText = lines.join("\n").trim();
  const nonSpaceChars = fullText.replace(/\s+/g, "").length;
  const hasTextLayer = nonSpaceChars > 0;
  const likelyScanned = nonSpaceChars < 12;

  return {
    pageNumber,
    text: fullText,
    items,
    hasTextLayer,
    likelyScanned,
  };
}

export function searchExtractedPages(
  extractedPages: Record<number, ExtractedPageText>,
  query: string
): SearchMatch[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const matches: SearchMatch[] = [];
  const pageNumbers = Object.keys(extractedPages)
    .map(Number)
    .sort((a, b) => a - b);

  for (const pageNumber of pageNumbers) {
    const pageData = extractedPages[pageNumber];
    if (!pageData) continue;

    let hitIdx = 0;
    for (const item of pageData.items) {
      if (item.str.toLowerCase().includes(q)) {
        matches.push({
          id: `${pageNumber}_${hitIdx}`,
          pageNumber,
          snippet: item.str.trim().slice(0, 90),
          matchIndexInPage: hitIdx,
          rects: [
            {
              x: item.x,
              y: item.y,
              width: item.width,
              height: item.height,
            },
          ],
        });
        hitIdx++;
      }
    }
  }

  return matches;
}
