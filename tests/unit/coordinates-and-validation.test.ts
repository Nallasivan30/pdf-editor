import { describe, expect, it } from "vitest";
import {
  normalizedPointToPdfPoints,
  normalizedRectToPdfPoints,
  normalizedRectToScreen,
  pdfJsTransformToNormalizedRect,
  screenToNormalized,
} from "@/lib/pdf/coordinates";
import {
  hasPdfMagicBytes,
  hexToRgbNormalized,
  validatePdfBytes,
  validatePdfFileMeta,
} from "@/lib/pdf/validation";

describe("PDF coordinate transforms", () => {
  it("converts screen coordinates to normalized 0..1 and back", () => {
    const norm = screenToNormalized(300, 200, 600, 800);
    expect(norm).toEqual({ x: 0.5, y: 0.25 });
    const screen = normalizedRectToScreen(
      { x: norm.x, y: norm.y, width: 0.25, height: 0.1 },
      600,
      800
    );
    expect(screen).toEqual({ x: 300, y: 200, width: 150, height: 80 });
  });

  it("flips Y axis cleanly when converting normalized rects to PDF points", () => {
    const pdfRect = normalizedRectToPdfPoints(
      { x: 0.1, y: 0.2, width: 0.5, height: 0.3 },
      600,
      800
    );
    expect(pdfRect.x).toBeCloseTo(60);
    expect(pdfRect.width).toBeCloseTo(300);
    expect(pdfRect.height).toBeCloseTo(240);
    // Bottom-left Y = 800 - (0.2 + 0.3)*800 = 400
    expect(pdfRect.y).toBeCloseTo(400);
  });

  it("converts normalized point and PDF.js transforms consistently", () => {
    const pt = normalizedPointToPdfPoints({ x: 0.5, y: 0.25 }, 600, 800);
    expect(pt).toEqual({ x: 300, y: 600 });

    const norm = pdfJsTransformToNormalizedRect([12, 0, 0, 12, 60, 700], 120, 12, 600, 800);
    expect(norm.x).toBeCloseTo(0.1);
    expect(norm.y).toBeGreaterThan(0.05);
    expect(norm.width).toBeCloseTo(0.2);
  });
});

describe("PDF validation", () => {
  it("detects valid %PDF- magic bytes and rejects invalid headers", () => {
    const valid = new TextEncoder().encode("%PDF-1.7\n1 0 obj");
    const invalid = new TextEncoder().encode("PNG\x00\x01\x02");
    expect(hasPdfMagicBytes(valid)).toBe(true);
    expect(hasPdfMagicBytes(invalid)).toBe(false);
  });

  it("validates file metadata limits, MIME, and extensions", () => {
    expect(
      validatePdfFileMeta({ name: "doc.pdf", type: "application/pdf", size: 1024 }, 25).valid
    ).toBe(true);
    expect(
      validatePdfFileMeta({ name: "image.png", type: "image/png", size: 1024 }, 25).code
    ).toBe("INVALID_EXTENSION");
    expect(
      validatePdfFileMeta({ name: "empty.pdf", type: "application/pdf", size: 0 }, 25).code
    ).toBe("EMPTY_FILE");
    expect(
      validatePdfFileMeta(
        { name: "huge.pdf", type: "application/pdf", size: 30 * 1024 * 1024 },
        25
      ).code
    ).toBe("FILE_TOO_LARGE");
  });

  it("rejects corrupted PDF byte streams cleanly", async () => {
    const corrupted = new TextEncoder().encode("%PDF-1.7\ngarbage-not-a-pdf");
    const res = await validatePdfBytes(corrupted);
    expect(res.valid).toBe(false);
    expect(res.code).toBe("CORRUPTED_STRUCTURE");
  });

  it("parses hex colors into normalized RGB", () => {
    expect(hexToRgbNormalized("#ff0080")).toEqual({ r: 1, g: 0, b: 128 / 255 });
  });
});
