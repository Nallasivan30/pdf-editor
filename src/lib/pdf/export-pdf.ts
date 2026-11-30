import {
  PDFDocument,
  StandardFonts,
  degrees,
  rgb,
  type PDFFont,
  type PDFPage,
} from "@cantoo/pdf-lib";
import type {
  EditorElement,
  FontFamilyOption,
  FormFieldValue,
  NativeTextReplacement,
  PageStateItem,
  TextElement,
  WatermarkConfig,
} from "@/types/editor";
import {
  normalizedPointToPdfPoints,
  normalizedRectToPdfPoints,
} from "@/lib/pdf/coordinates";
import { hexToRgbNormalized } from "@/lib/pdf/validation";
import { applyNativeTextReplacementsOnPage } from "@/lib/pdf/native-text-edit";

export interface ExportPdfOptions {
  sourceBytes: Uint8Array;
  externalDocs?: Record<string, Uint8Array>;
  pages: PageStateItem[];
  elements: EditorElement[];
  nativeReplacements: NativeTextReplacement[];
  watermark: WatermarkConfig;
  formFields: Record<string, FormFieldValue>;
  currentPageNumber?: number;
  flattenForms?: boolean;
}

export interface ExportPdfResult {
  bytes: Uint8Array;
  nativeAppliedCount: number;
  nativeFallbackCount: number;
  verifiedPageCount: number;
}

function resolveStandardFont(
  family: FontFamilyOption,
  bold: boolean,
  italic: boolean
): StandardFonts {
  if (family === "TimesRoman") {
    if (bold && italic) return StandardFonts.TimesRomanBoldItalic;
    if (bold) return StandardFonts.TimesRomanBold;
    if (italic) return StandardFonts.TimesRomanItalic;
    return StandardFonts.TimesRoman;
  }
  if (family === "Courier") {
    if (bold && italic) return StandardFonts.CourierBoldOblique;
    if (bold) return StandardFonts.CourierBold;
    if (italic) return StandardFonts.CourierOblique;
    return StandardFonts.Courier;
  }
  if (bold && italic) return StandardFonts.HelveticaBoldOblique;
  if (bold) return StandardFonts.HelveticaBold;
  if (italic) return StandardFonts.HelveticaOblique;
  return StandardFonts.Helvetica;
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const comma = dataUrl.indexOf(",");
  const b64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
  if (typeof atob === "function") {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  return new Uint8Array(Buffer.from(b64, "base64"));
}

async function ensurePngOrJpegBytes(
  dataUrl: string,
  mimeType: "image/png" | "image/jpeg" | "image/webp"
): Promise<{ bytes: Uint8Array; isPng: boolean }> {
  if (mimeType === "image/png") {
    return { bytes: dataUrlToUint8Array(dataUrl), isPng: true };
  }
  if (mimeType === "image/jpeg") {
    return { bytes: dataUrlToUint8Array(dataUrl), isPng: false };
  }
  // Transcode WebP to PNG in browser via Canvas API
  if (typeof document !== "undefined") {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Failed to decode WebP image"));
      el.src = dataUrl;
    });
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth || 200;
    canvas.height = img.naturalHeight || 200;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(img, 0, 0);
      const pngUrl = canvas.toDataURL("image/png");
      return { bytes: dataUrlToUint8Array(pngUrl), isPng: true };
    }
  }
  return { bytes: dataUrlToUint8Array(dataUrl), isPng: true };
}

function sanitizeWinAnsiText(input: string): string {
  // Replace unsupported control/non-WinAnsi glyphs safely so standard PDF fonts never throw
  return input.replace(/[^\x09\x0a\x0d\x20-\xff]/g, "?");
}

function wrapTextLines(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidthPt: number
): string[] {
  const safe = sanitizeWinAnsiText(text);
  const rawParagraphs = safe.split(/\r?\n/);
  const lines: string[] = [];

  for (const para of rawParagraphs) {
    if (!para) {
      lines.push("");
      continue;
    }
    const words = para.split(" ");
    let current = "";
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      let width = 0;
      try {
        width = font.widthOfTextAtSize(candidate, fontSize);
      } catch {
        width = candidate.length * fontSize * 0.55;
      }
      if (width <= maxWidthPt || !current) {
        current = candidate;
      } else {
        lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

export async function exportEditedPdf(options: ExportPdfOptions): Promise<ExportPdfResult> {
  const {
    sourceBytes,
    externalDocs = {},
    pages,
    elements,
    nativeReplacements,
    watermark,
    formFields,
    currentPageNumber = 1,
    flattenForms = false,
  } = options;

  const srcDoc = await PDFDocument.load(sourceBytes, { ignoreEncryption: true });

  // Apply form field updates on source document before copying pages if page structure wasn't altered
  const fieldNames = Object.keys(formFields);
  if (fieldNames.length > 0) {
    try {
      const form = srcDoc.getForm();
      for (const name of fieldNames) {
        const entry = formFields[name];
        if (!entry) continue;
        try {
          if (entry.type === "text") {
            form.getTextField(name).setText(String(entry.value ?? ""));
          } else if (entry.type === "checkbox") {
            const cb = form.getCheckBox(name);
            if (entry.value) cb.check();
            else cb.uncheck();
          } else if (entry.type === "radio" && entry.value) {
            form.getRadioGroup(name).select(String(entry.value));
          } else if (entry.type === "dropdown" && entry.value) {
            form.getDropdown(name).select(String(entry.value));
          }
        } catch {
          // Ignore individual incompatible field mutations
        }
      }
      if (flattenForms) form.flatten();
    } catch {
      // Document may not contain an AcroForm
    }
  }

  // Load any external imported PDFs
  const loadedExternal: Record<string, PDFDocument> = {};
  for (const [key, bytes] of Object.entries(externalDocs)) {
    loadedExternal[key] = await PDFDocument.load(bytes, { ignoreEncryption: true });
  }

  // Build output document preserving exact page order, rotations, blanks, and imports
  const outDoc = await PDFDocument.create();
  try {
    const title = srcDoc.getTitle();
    const author = srcDoc.getAuthor();
    if (title) outDoc.setTitle(title);
    if (author) outDoc.setAuthor(author);
    outDoc.setProducer("FolioPDF Engine");
  } catch {
    // Metadata optional
  }

  const fontCache = new Map<string, PDFFont>();
  const getFont = async (family: FontFamilyOption, bold: boolean, italic: boolean) => {
    const key = `${family}_${bold}_${italic}`;
    const cached = fontCache.get(key);
    if (cached) return cached;
    const embedded = await outDoc.embedFont(resolveStandardFont(family, bold, italic));
    fontCache.set(key, embedded);
    return embedded;
  };

  for (let i = 0; i < pages.length; i++) {
    const pageItem = pages[i];
    if (!pageItem) continue;

    let outPage: PDFPage;
    if (pageItem.isBlank || pageItem.sourcePageNumber === null) {
      outPage = outDoc.addPage([pageItem.widthPt || 612, pageItem.heightPt || 792]);
    } else if (pageItem.externalDocKey && loadedExternal[pageItem.externalDocKey]) {
      const extDoc = loadedExternal[pageItem.externalDocKey]!;
      const [copied] = await outDoc.copyPages(extDoc, [pageItem.sourcePageNumber - 1]);
      outPage = outDoc.addPage(copied);
    } else {
      const [copied] = await outDoc.copyPages(srcDoc, [pageItem.sourcePageNumber - 1]);
      outPage = outDoc.addPage(copied);
    }

    if (pageItem.rotation !== 0) {
      const existingAngle = outPage.getRotation().angle;
      outPage.setRotation(degrees((existingAngle + pageItem.rotation) % 360));
    }
  }

  let nativeAppliedCount = 0;
  let nativeFallbackCount = 0;

  // Apply Mode A native text replacements per page, falling back to auto-sized overlay boxes when needed
  for (let i = 0; i < outDoc.getPageCount(); i++) {
    const pageNum = i + 1;
    const pageReps = nativeReplacements.filter((r) => r.pageNumber === pageNum);
    if (pageReps.length === 0) continue;

    // Only attempt raw content-stream literal replacement for single-line, unstyled edits that don't expand substantially
    const streamCandidates = pageReps.filter(
      (r) =>
        r.nativeSupported &&
        !r.styleModified &&
        !r.newText.includes("\n") &&
        r.newText.length <= Math.max(r.originalText.length * 1.15, r.originalText.length + 4)
    );
    const { appliedIds } = applyNativeTextReplacementsOnPage(outDoc, i, streamCandidates);
    const appliedSet = new Set(appliedIds);
    const fallbackIds = pageReps.filter((r) => !appliedSet.has(r.id)).map((r) => r.id);

    nativeAppliedCount += appliedIds.length;
    nativeFallbackCount += fallbackIds.length;

    for (const fbId of fallbackIds) {
      const rep = pageReps.find((r) => r.id === fbId);
      if (!rep) continue;
      const outPage = outDoc.getPage(i);
      const { width: pw, height: ph } = outPage.getSize();
      const origBox = normalizedRectToPdfPoints(
        { x: rep.x, y: rep.y, width: rep.width, height: rep.height },
        pw,
        ph
      );
      const fontSize = Math.max(6, rep.fontSize);
      const fontFamily: FontFamilyOption = rep.fontName.toLowerCase().includes("times")
        ? "TimesRoman"
        : rep.fontName.toLowerCase().includes("courier")
          ? "Courier"
          : "Helvetica";
      const font = await getFont(fontFamily, Boolean(rep.bold), Boolean(rep.italic));
      const fg = hexToRgbNormalized(rep.color || "#0f172a");

      const maxAvailWidth = rep.customSized
        ? Math.max(12, origBox.width - 4)
        : Math.max(origBox.width, pw - origBox.x - 24);
      const lines = wrapTextLines(rep.newText, font, fontSize, maxAvailWidth);
      const lineStep = fontSize * 1.2;
      const widestLine = lines.reduce((maxW, line) => {
        try {
          return Math.max(maxW, font.widthOfTextAtSize(line, fontSize));
        } catch {
          return Math.max(maxW, line.length * fontSize * 0.55);
        }
      }, 0);

      const coverWidth = rep.customSized
        ? origBox.width
        : Math.min(maxAvailWidth, Math.max(origBox.width, widestLine + 6));
      const textHeight = rep.customSized
        ? origBox.height
        : Math.max(origBox.height, lines.length * lineStep + 4);
      const topY = origBox.y + origBox.height;
      const coverBottomY = Math.max(12, topY - textHeight);

      outPage.drawRectangle({
        x: origBox.x,
        y: coverBottomY,
        width: coverWidth,
        height: topY - coverBottomY,
        color: rgb(1, 1, 1),
      });

      lines.forEach((line, lineIdx) => {
        const lineY = topY - fontSize - lineIdx * lineStep;
        if (lineY < 10) return;
        outPage.drawText(line, {
          x: origBox.x + 1,
          y: lineY,
          size: fontSize,
          font,
          color: rgb(fg.r, fg.g, fg.b),
        });
      });
    }
  }

  // Render overlay/annotation/image/signature/watermark elements per page
  for (let i = 0; i < outDoc.getPageCount(); i++) {
    const pageNum = i + 1;
    const outPage = outDoc.getPage(i);
    const { width: pw, height: ph } = outPage.getSize();
    const pageElements = elements.filter((el) => el.pageNumber === pageNum);

    for (const el of pageElements) {
      if (el.kind === "text" || el.kind === "overlay-text" || el.kind === "ocr-text") {
        await drawTextElement(outPage, el, pw, ph, getFont);
      } else if (el.kind === "pen" || el.kind === "highlighter-pen") {
        const { r, g, b } = hexToRgbNormalized(el.color);
        const alpha = el.kind === "highlighter-pen" ? Math.min(0.4, el.opacity) : el.opacity;
        for (let k = 1; k < el.points.length; k++) {
          const p0 = normalizedPointToPdfPoints(el.points[k - 1]!, pw, ph);
          const p1 = normalizedPointToPdfPoints(el.points[k]!, pw, ph);
          outPage.drawLine({
            start: p0,
            end: p1,
            thickness: el.strokeWidth,
            color: rgb(r, g, b),
            opacity: alpha,
          });
        }
      } else if (el.kind === "image" || el.kind === "signature") {
        const box = normalizedRectToPdfPoints(
          { x: el.x, y: el.y, width: el.width, height: el.height },
          pw,
          ph
        );
        try {
          const { bytes, isPng } = await ensurePngOrJpegBytes(el.dataUrl, el.mimeType);
          const embedded = isPng
            ? await outDoc.embedPng(bytes)
            : await outDoc.embedJpg(bytes);
          outPage.drawImage(embedded, {
            x: box.x,
            y: box.y,
            width: box.width,
            height: box.height,
            rotate: degrees(-el.rotation),
            opacity: el.opacity,
          });
        } catch {
          // Skip invalid image data safely
        }
      } else if (el.kind === "note") {
        const pt = normalizedPointToPdfPoints({ x: el.x, y: el.y }, pw, ph);
        const font = await getFont("Helvetica", true, false);
        outPage.drawRectangle({
          x: pt.x,
          y: pt.y - 24,
          width: 150,
          height: 24,
          color: rgb(0.99, 0.94, 0.54),
          borderColor: rgb(0.85, 0.65, 0.13),
          borderWidth: 1,
        });
        outPage.drawText(sanitizeWinAnsiText(`Note: ${el.comment.slice(0, 28)}`), {
          x: pt.x + 6,
          y: pt.y - 16,
          size: 8,
          font,
          color: rgb(0.15, 0.15, 0.15),
        });
      } else if (
        el.kind === "highlight" ||
        el.kind === "underline" ||
        el.kind === "strikethrough" ||
        el.kind === "rect" ||
        el.kind === "circle" ||
        el.kind === "line" ||
        el.kind === "arrow" ||
        el.kind === "redact"
      ) {
        // Shape elements
        const box = normalizedRectToPdfPoints(
          { x: el.x, y: el.y, width: el.width, height: el.height },
          pw,
          ph
        );
        const stroke = hexToRgbNormalized(el.strokeColor);
        const fill = hexToRgbNormalized(el.fillColor);

        if (el.kind === "highlight") {
          outPage.drawRectangle({
            x: box.x,
            y: box.y,
            width: box.width,
            height: box.height,
            color: rgb(fill.r, fill.g, fill.b),
            opacity: Math.min(0.45, el.opacity),
          });
        } else if (el.kind === "underline") {
          outPage.drawLine({
            start: { x: box.x, y: box.y },
            end: { x: box.x + box.width, y: box.y },
            thickness: Math.max(1.5, el.strokeWidth),
            color: rgb(stroke.r, stroke.g, stroke.b),
            opacity: el.opacity,
          });
        } else if (el.kind === "strikethrough") {
          const midY = box.y + box.height / 2;
          outPage.drawLine({
            start: { x: box.x, y: midY },
            end: { x: box.x + box.width, y: midY },
            thickness: Math.max(1.5, el.strokeWidth),
            color: rgb(stroke.r, stroke.g, stroke.b),
            opacity: el.opacity,
          });
        } else if (el.kind === "rect" || el.kind === "redact") {
          outPage.drawRectangle({
            x: box.x,
            y: box.y,
            width: box.width,
            height: box.height,
            ...(el.kind === "redact"
              ? { color: rgb(0, 0, 0), opacity: 1 }
              : {
                  borderColor: rgb(stroke.r, stroke.g, stroke.b),
                  borderWidth: el.strokeWidth,
                  ...(el.fillColor !== "transparent"
                    ? { color: rgb(fill.r, fill.g, fill.b), opacity: el.opacity }
                    : { opacity: el.opacity }),
                }),
          });
        } else if (el.kind === "circle") {
          outPage.drawEllipse({
            x: box.x + box.width / 2,
            y: box.y + box.height / 2,
            xScale: Math.max(2, box.width / 2),
            yScale: Math.max(2, box.height / 2),
            borderColor: rgb(stroke.r, stroke.g, stroke.b),
            borderWidth: el.strokeWidth,
            ...(el.fillColor !== "transparent"
              ? { color: rgb(fill.r, fill.g, fill.b), opacity: el.opacity }
              : { opacity: el.opacity }),
          });
        } else if (el.kind === "line" || el.kind === "arrow") {
          const start = normalizedPointToPdfPoints({ x: el.x, y: el.y }, pw, ph);
          const end = normalizedPointToPdfPoints(
            { x: el.x2 ?? el.x + el.width, y: el.y2 ?? el.y + el.height },
            pw,
            ph
          );
          outPage.drawLine({
            start,
            end,
            thickness: el.strokeWidth,
            color: rgb(stroke.r, stroke.g, stroke.b),
            opacity: el.opacity,
          });
          if (el.kind === "arrow") {
            const angle = Math.atan2(end.y - start.y, end.x - start.x);
            const headLen = 10;
            outPage.drawLine({
              start: end,
              end: {
                x: end.x - headLen * Math.cos(angle - Math.PI / 6),
                y: end.y - headLen * Math.sin(angle - Math.PI / 6),
              },
              thickness: el.strokeWidth,
              color: rgb(stroke.r, stroke.g, stroke.b),
              opacity: el.opacity,
            });
            outPage.drawLine({
              start: end,
              end: {
                x: end.x - headLen * Math.cos(angle + Math.PI / 6),
                y: end.y - headLen * Math.sin(angle + Math.PI / 6),
              },
              thickness: el.strokeWidth,
              color: rgb(stroke.r, stroke.g, stroke.b),
              opacity: el.opacity,
            });
          }
        }
      }
    }

    // Apply watermark if enabled
    if (watermark.enabled && (watermark.pageScope === "all" || pageNum === currentPageNumber)) {
      const wmColor = hexToRgbNormalized(watermark.color);
      const wmFont = await getFont("Helvetica", true, false);
      if (watermark.type === "text" && watermark.text.trim()) {
        const text = sanitizeWinAnsiText(watermark.text);
        if (watermark.position === "tile") {
          for (let x = 60; x < pw; x += 220) {
            for (let y = 80; y < ph; y += 180) {
              outPage.drawText(text, {
                x,
                y,
                size: Math.min(36, watermark.fontSize),
                font: wmFont,
                color: rgb(wmColor.r, wmColor.g, wmColor.b),
                opacity: watermark.opacity,
                rotate: degrees(watermark.rotation),
              });
            }
          }
        } else {
          const textWidth = wmFont.widthOfTextAtSize(text, watermark.fontSize);
          let x = (pw - textWidth) / 2;
          let y = ph / 2;
          if (watermark.position === "top-left") {
            x = 40;
            y = ph - 60;
          } else if (watermark.position === "top-right") {
            x = Math.max(20, pw - textWidth - 40);
            y = ph - 60;
          } else if (watermark.position === "bottom-left") {
            x = 40;
            y = 40;
          } else if (watermark.position === "bottom-right") {
            x = Math.max(20, pw - textWidth - 40);
            y = 40;
          }
          outPage.drawText(text, {
            x,
            y,
            size: watermark.fontSize,
            font: wmFont,
            color: rgb(wmColor.r, wmColor.g, wmColor.b),
            opacity: watermark.opacity,
            rotate: degrees(watermark.rotation),
          });
        }
      }
    }
  }

  const savedBytes = await outDoc.save();

  // Verify exported bytes parse cleanly
  const verifiedDoc = await PDFDocument.load(savedBytes, { ignoreEncryption: true });

  return {
    bytes: savedBytes,
    nativeAppliedCount,
    nativeFallbackCount,
    verifiedPageCount: verifiedDoc.getPageCount(),
  };
}

async function drawTextElement(
  outPage: PDFPage,
  el: TextElement,
  pw: number,
  ph: number,
  getFont: (family: FontFamilyOption, bold: boolean, italic: boolean) => Promise<PDFFont>
) {
  const box = normalizedRectToPdfPoints(
    { x: el.x, y: el.y, width: el.width, height: el.height },
    pw,
    ph
  );

  if (el.backgroundColor && el.backgroundColor !== "transparent") {
    const bg = hexToRgbNormalized(el.backgroundColor);
    outPage.drawRectangle({
      x: box.x,
      y: box.y,
      width: box.width,
      height: box.height,
      color: rgb(bg.r, bg.g, bg.b),
      opacity: el.opacity,
    });
  }

  const font = await getFont(el.fontFamily, el.bold, el.italic);
  const fg = hexToRgbNormalized(el.color);
  const lines = wrapTextLines(el.text, font, el.fontSize, Math.max(24, box.width - 6));
  const lineStep = el.fontSize * (el.lineHeight || 1.35);

  lines.forEach((line, idx) => {
    const lineY = box.y + box.height - el.fontSize - 3 - idx * lineStep;
    if (lineY < box.y - el.fontSize) return;
    let lineWidth = 0;
    try {
      lineWidth = font.widthOfTextAtSize(line, el.fontSize);
    } catch {
      lineWidth = line.length * el.fontSize * 0.5;
    }

    let lineX = box.x + 4;
    if (el.align === "center") {
      lineX = box.x + Math.max(4, (box.width - lineWidth) / 2);
    } else if (el.align === "right") {
      lineX = box.x + Math.max(4, box.width - lineWidth - 4);
    }

    outPage.drawText(line, {
      x: lineX,
      y: lineY,
      size: el.fontSize,
      font,
      color: rgb(fg.r, fg.g, fg.b),
      opacity: el.opacity,
    });

    if (el.underline && line.trim()) {
      outPage.drawLine({
        start: { x: lineX, y: lineY - 1.5 },
        end: { x: lineX + lineWidth, y: lineY - 1.5 },
        thickness: Math.max(0.8, el.fontSize / 14),
        color: rgb(fg.r, fg.g, fg.b),
        opacity: el.opacity,
      });
    }
  });
}
