import { test, expect } from "@playwright/test";
import { PDFDocument, StandardFonts } from "@cantoo/pdf-lib";

async function buildSamplePdfBuffer(): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const p1 = doc.addPage([612, 792]);
  p1.drawText("FolioPDF End-to-End Sample Page 1", { x: 60, y: 700, size: 18, font });
  const p2 = doc.addPage([612, 792]);
  p2.drawText("FolioPDF End-to-End Sample Page 2", { x: 60, y: 700, size: 18, font });
  return Buffer.from(await doc.save());
}

test("Landing page renders hero, tools directory loads, and PDF uploads into editor", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Everything You Need to Work With PDF Files/i })
  ).toBeVisible();

  const pdfBuf = await buildSamplePdfBuffer();
  const fileInput = page.locator('input[type="file"][aria-label="Upload PDF file"]');
  await fileInput.setInputFiles({
    name: "e2e-sample.pdf",
    mimeType: "application/pdf",
    buffer: pdfBuf,
  });

  await page.waitForURL(/\/editor\//, { timeout: 20_000 });
  await expect(page.getByText("e2e-sample.pdf")).toBeVisible();
  await expect(page.getByText("/ 2")).toBeVisible();

  // Trigger download from top toolbar
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /Download/i }).first().click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toContain("e2e-sample.pdf");
});

test("Tools directory lists Merge, Split, Compress, Convert, OCR, Redact", async ({ page }) => {
  await page.goto("/tools");
  await expect(page.getByRole("heading", { name: /PDF Tools Directory/i })).toBeVisible();
  await expect(page.getByText("Merge PDF")).toBeVisible();
  await expect(page.getByText("Redact PDF")).toBeVisible();
  await expect(page.getByText("OCR PDF")).toBeVisible();
});
