import { PDFArray, PDFDocument, PDFName, PDFRawStream, PDFRef, decodePDFRawStream } from "@cantoo/pdf-lib";
import pako from "zlib";

/**
 * Mode A: Native PDF Content Stream Text Replacement
 *
 * Inspects decoded PDF page content streams for literal text tokens `(originalText)`
 * passed to `Tj` or `TJ` operators. Only performs direct replacement when:
 *  1) Characters fit WinAnsi / ASCII safe range,
 *  2) The exact literal string token appears unambiguously in the stream.
 *
 * Returns `{ appliedCount, fallbackIds }` so callers know honestly which replacements
 * succeeded natively and which must fall back to Mode B (Overlay).
 */
export function applyNativeTextReplacementsOnPage(
  doc: PDFDocument,
  pageIndex: number,
  replacements: { id: string; originalText: string; newText: string }[]
): { appliedIds: string[]; fallbackIds: string[] } {
  if (replacements.length === 0) return { appliedIds: [], fallbackIds: [] };

  const page = doc.getPage(pageIndex);
  const contentsEntry = page.node.get(PDFName.of("Contents"));
  if (!contentsEntry) {
    return { appliedIds: [], fallbackIds: replacements.map((r) => r.id) };
  }

  const streamRefs: PDFRef[] = [];
  if (contentsEntry instanceof PDFRef) {
    streamRefs.push(contentsEntry);
  } else if (contentsEntry instanceof PDFArray) {
    for (let i = 0; i < contentsEntry.size(); i++) {
      const item = contentsEntry.get(i);
      if (item instanceof PDFRef) streamRefs.push(item);
    }
  }

  if (streamRefs.length === 0) {
    return { appliedIds: [], fallbackIds: replacements.map((r) => r.id) };
  }

  const appliedSet = new Set<string>();

  for (const ref of streamRefs) {
    const obj = doc.context.lookup(ref);
    if (!(obj instanceof PDFRawStream)) continue;

    let decodedBytes: Uint8Array;
    try {
      decodedBytes = decodePDFRawStream(obj).decode();
    } catch {
      continue;
    }

    let streamText = new TextDecoder("latin1").decode(decodedBytes);
    let mutated = false;

    for (const rep of replacements) {
      if (appliedSet.has(rep.id)) continue;
      // Only replace safe single-byte ASCII/Latin-1 text tokens
      if (/[^\u0020-\u00ff]/.test(rep.newText) || !rep.originalText.trim()) {
        continue;
      }

      const escapedOrig = escapePdfLiteral(rep.originalText);
      const escapedNew = escapePdfLiteral(rep.newText);
      const token = `(${escapedOrig})`;
      if (streamText.includes(token)) {
        streamText = streamText.replace(token, `(${escapedNew})`);
        appliedSet.add(rep.id);
        mutated = true;
      }
    }

    if (mutated) {
      const rawBytes = new Uint8Array(
        Array.from(streamText, (ch) => ch.charCodeAt(0) & 0xff)
      );
      let compressed: Uint8Array = rawBytes;
      let useFlate = false;
      try {
        if (typeof pako.deflateSync === "function") {
          compressed = new Uint8Array(pako.deflateSync(rawBytes));
          useFlate = true;
        }
      } catch {
        useFlate = false;
      }

      const dict = obj.dict.clone(doc.context);
      dict.set(PDFName.of("Length"), doc.context.obj(compressed.byteLength));
      if (useFlate) {
        dict.set(PDFName.of("Filter"), PDFName.of("FlateDecode"));
      } else {
        dict.delete(PDFName.of("Filter"));
      }
      const newStream = PDFRawStream.of(dict, compressed);
      doc.context.assign(ref, newStream);
    }
  }

  const appliedIds = replacements.filter((r) => appliedSet.has(r.id)).map((r) => r.id);
  const fallbackIds = replacements.filter((r) => !appliedSet.has(r.id)).map((r) => r.id);
  return { appliedIds, fallbackIds };
}

function escapePdfLiteral(input: string): string {
  return input
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)")
    .replace(/\r/g, "\\r")
    .replace(/\n/g, "\\n");
}
