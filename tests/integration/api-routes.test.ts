// @vitest-environment node
import { describe, expect, it, vi, beforeEach } from "vitest";
import { PDFDocument, StandardFonts } from "@cantoo/pdf-lib";

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => undefined,
  }),
}));

async function makePdfFile(name: string, text: string): Promise<File> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([612, 792]);
  page.drawText(text, { x: 50, y: 700, size: 14, font });
  const bytes = await doc.save();
  return new File([new Uint8Array(bytes)], name, { type: "application/pdf" });
}

describe("PDF API route handlers", () => {
  beforeEach(() => {
    process.env.STORAGE_LOCAL_DIR = "./storage/test-api";
  });

  it("validates upload payloads and rejects non-PDFs", async () => {
    const { POST } = await import("@/app/api/pdf/upload/route");
    const badForm = new FormData();
    badForm.append("file", new File(["not a pdf"], "bad.pdf", { type: "application/pdf" }));
    const badRes = await POST(new Request("http://localhost/api/pdf/upload", { method: "POST", body: badForm }));
    expect(badRes.status).toBe(400);

    const goodForm = new FormData();
    goodForm.append("file", await makePdfFile("valid.pdf", "API Route Test PDF"));
    const goodRes = await POST(new Request("http://localhost/api/pdf/upload", { method: "POST", body: goodForm }));
    expect(goodRes.status).toBe(200);
    const json = (await goodRes.json()) as { documentId: string; pageCount: number };
    expect(json.documentId).toBeTruthy();
    expect(json.pageCount).toBe(1);
  });

  it("merges and splits PDFs via API route handlers", async () => {
    const { POST: mergePost } = await import("@/app/api/pdf/merge/route");
    const { POST: splitPost } = await import("@/app/api/pdf/split/route");

    const mergeForm = new FormData();
    mergeForm.append("files", await makePdfFile("one.pdf", "Doc One"));
    mergeForm.append("files", await makePdfFile("two.pdf", "Doc Two"));

    const mergeRes = await mergePost(
      new Request("http://localhost/api/pdf/merge", { method: "POST", body: mergeForm })
    );
    expect(mergeRes.status).toBe(200);
    expect(mergeRes.headers.get("X-Total-Pages")).toBe("2");

    const mergedBytes = new Uint8Array(await mergeRes.arrayBuffer());
    const splitForm = new FormData();
    splitForm.append("file", new File([mergedBytes], "merged.pdf", { type: "application/pdf" }));
    splitForm.append("mode", "extract");
    splitForm.append("ranges", "2");

    const splitRes = await splitPost(
      new Request("http://localhost/api/pdf/split", { method: "POST", body: splitForm })
    );
    expect(splitRes.status).toBe(200);
    const splitDoc = await PDFDocument.load(new Uint8Array(await splitRes.arrayBuffer()));
    expect(splitDoc.getPageCount()).toBe(1);
  });
});
