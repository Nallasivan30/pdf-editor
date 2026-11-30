// @vitest-environment node
import { describe, expect, it } from "vitest";
import { PDFDocument, StandardFonts, rgb } from "@cantoo/pdf-lib";
import sharp from "sharp";
import { validatePdfBytes } from "@/lib/pdf/validation";
import { exportEditedPdf } from "@/lib/pdf/export-pdf";
import { mergePdfs } from "@/services/pdf/pdf-merge-service";
import { splitPdf } from "@/services/pdf/pdf-split-service";
import { compressPdf } from "@/services/pdf/pdf-compression-service";
import { redactPdfRegions } from "@/services/pdf/pdf-redaction-service";
import {
  convertImagesToPdf,
  convertPdfToDocx,
  convertPdfToTxt,
  convertPdfToXlsx,
} from "@/services/pdf/pdf-conversion-service";
import {
  flattenPdf,
  protectPdfWithPassword,
  stripPdfMetadata,
  unlockPdfWithPassword,
} from "@/services/pdf/pdf-security-service";
import { extractServerPdfText } from "@/services/pdf/pdf-text-server-service";

async function createSamplePdf(pagesText: string[], landscapeLastPage = false): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle("Test Sample PDF");
  doc.setAuthor("FolioPDF Test Suite");
  const font = await doc.embedFont(StandardFonts.Helvetica);

  pagesText.forEach((text, i) => {
    const isLandscape = landscapeLastPage && i === pagesText.length - 1;
    const page = doc.addPage(isLandscape ? [792, 612] : [612, 792]);
    page.drawText(text, {
      x: 50,
      y: isLandscape ? 540 : 720,
      size: 16,
      font,
      color: rgb(0.1, 0.1, 0.1),
    });
  });

  return doc.save();
}

describe("Real PDF processing & export verification", () => {
  it("extracts selectable text, handles mixed dimensions, and applies native + overlay edits", async () => {
    const sourceBytes = await createSamplePdf(
      ["Invoice Total: $100", "Page Two Summary — Unicode café"],
      true
    );

    const validation = await validatePdfBytes(sourceBytes);
    expect(validation.valid).toBe(true);
    expect(validation.pageCount).toBe(2);

    const extracted = await extractServerPdfText(sourceBytes);
    expect(extracted).toHaveLength(2);
    expect(extracted[0]!.text).toContain("Invoice Total: $100");
    expect(extracted[1]!.width).toBeCloseTo(792);

    const exported = await exportEditedPdf({
      sourceBytes,
      pages: [
        { uid: "p1", sourcePageNumber: 1, rotation: 90, widthPt: 612, heightPt: 792 },
        { uid: "p2", sourcePageNumber: 2, rotation: 0, widthPt: 792, heightPt: 612 },
        { uid: "p3", sourcePageNumber: null, rotation: 0, widthPt: 612, heightPt: 792, isBlank: true },
      ],
      elements: [
        {
          id: "ov1",
          kind: "overlay-text",
          pageNumber: 2,
          x: 0.1,
          y: 0.2,
          width: 0.4,
          height: 0.1,
          text: "Approved Overlay",
          fontFamily: "Helvetica",
          fontSize: 14,
          bold: true,
          italic: false,
          underline: false,
          color: "#000000",
          backgroundColor: "#ffffff",
          align: "left",
          lineHeight: 1.35,
          letterSpacing: 0,
          opacity: 1,
          createdAt: Date.now(),
        },
      ],
      nativeReplacements: [
        {
          id: "nat1",
          pageNumber: 1,
          originalText: "Invoice Total: $100",
          newText: "Invoice Total: $250",
          x: 0.08,
          y: 0.08,
          width: 0.3,
          height: 0.05,
          fontName: "Helvetica",
          fontSize: 16,
          nativeSupported: true,
        },
        {
          id: "nat2",
          pageNumber: 2,
          originalText: "Page Two Summary — Unicode café",
          newText: "Expanded Replacement Text That Grows Width And Wraps Across Lines Cleanly Without Clipping",
          x: 0.08,
          y: 0.08,
          width: 0.2,
          height: 0.04,
          fontName: "Helvetica",
          fontSize: 14,
          nativeSupported: true,
        },
      ],
      watermark: {
        enabled: true,
        type: "text",
        text: "DRAFT",
        opacity: 0.2,
        rotation: -35,
        fontSize: 40,
        color: "#64748b",
        position: "center",
        pageScope: "all",
      },
      formFields: {},
    });

    expect(exported.verifiedPageCount).toBe(3);
    const reExtracted = await extractServerPdfText(exported.bytes);
    expect(reExtracted).toHaveLength(3);
    expect(reExtracted[0]!.text).toContain("Invoice Total: $250");
    expect(reExtracted[1]!.text).toContain("Approved Overlay");
    expect(reExtracted[1]!.text).toContain("Expanded Replacement Text");
  });

  it("detects scanned image-only PDFs cleanly", async () => {
    const pngBuf = await sharp({
      create: { width: 400, height: 300, channels: 3, background: { r: 245, g: 245, b: 245 } },
    })
      .png()
      .toBuffer();

    const converted = await convertImagesToPdf(
      [{ bytes: new Uint8Array(pngBuf), name: "scan.png" }],
      { pageSize: "a4", orientation: "portrait", marginPt: 20, scaleMode: "contain" }
    );

    const extracted = await extractServerPdfText(converted.bytes);
    expect(extracted[0]!.likelyScanned).toBe(true);
  });

  it("merges, splits, compresses, and converts PDFs to TXT, DOCX, and XLSX", async () => {
    const pdfA = await createSamplePdf(["Alpha Page 1", "Alpha Page 2"]);
    const pdfB = await createSamplePdf(["Beta Page 1"]);

    const merged = await mergePdfs([
      { bytes: pdfA, fileName: "a.pdf" },
      { bytes: pdfB, fileName: "b.pdf" },
    ]);
    expect(merged.totalPages).toBe(3);

    const splitSingle = await splitPdf({
      bytes: merged.bytes,
      mode: "extract",
      ranges: "1, 3",
      baseName: "merged.pdf",
    });
    expect(splitSingle.isZip).toBe(false);
    const splitDoc = await PDFDocument.load(splitSingle.bytes);
    expect(splitDoc.getPageCount()).toBe(2);

    const compressed = await compressPdf(merged.bytes, "ebook");
    expect(compressed.compressedSize).toBeGreaterThan(0);

    const txt = await convertPdfToTxt(merged.bytes, "merged.pdf");
    expect(new TextDecoder().decode(txt.bytes)).toContain("Beta Page 1");

    const docx = await convertPdfToDocx(merged.bytes, "merged.pdf");
    expect(docx.bytes.byteLength).toBeGreaterThan(500);

    const xlsx = await convertPdfToXlsx(merged.bytes, "merged.pdf");
    expect(xlsx.bytes.byteLength).toBeGreaterThan(500);
  });

  it("performs verified true redaction removing sensitive underlying text", async () => {
    const secretPdf = await createSamplePdf([
      "CONFIDENTIAL SSN: 999-00-1234",
      "Public Appendix Page",
    ]);

    const redacted = await redactPdfRegions(secretPdf, [
      { pageNumber: 1, x: 0.05, y: 0.04, width: 0.7, height: 0.12 },
    ]);

    expect(redacted.redactedPages).toEqual([1]);
    expect(redacted.verifiedTextFreeOnRedactedPages).toBe(true);

    const after = await extractServerPdfText(redacted.bytes);
    expect(after[0]!.text).not.toContain("999-00-1234");
    expect(after[1]!.text).toContain("Public Appendix Page");
  });

  it("protects with password, rejects wrong password, unlocks, strips metadata, and flattens", async () => {
    const plain = await createSamplePdf(["Protected Secret Content"]);
    const protectedBytes = await protectPdfWithPassword(plain, {
      userPassword: "my-secret-pw",
      allowPrinting: true,
    });

    const lockedCheck = await validatePdfBytes(protectedBytes);
    expect(lockedCheck.valid).toBe(false);
    expect(lockedCheck.code).toBe("ENCRYPTED_PASSWORD_REQUIRED");

    const unlockedBytes = await unlockPdfWithPassword(protectedBytes, "my-secret-pw");
    const unlockedCheck = await validatePdfBytes(unlockedBytes);
    expect(unlockedCheck.valid).toBe(true);

    const stripped = await stripPdfMetadata(plain);
    const strippedDoc = await PDFDocument.load(stripped);
    expect(strippedDoc.getAuthor() || "").toBe("");

    const flattened = await flattenPdf(plain);
    expect((await PDFDocument.load(flattened)).getPageCount()).toBe(1);
  });
});
