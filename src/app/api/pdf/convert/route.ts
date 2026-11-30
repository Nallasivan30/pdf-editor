import { NextResponse } from "next/server";
import { validatePdfBytes } from "@/lib/pdf/validation";
import {
  convertImagesToPdf,
  convertOfficeToPdf,
  convertPdfToDocx,
  convertPdfToImages,
  convertPdfToPptx,
  convertPdfToTxt,
  convertPdfToXlsx,
  type ConversionMode,
  type ConversionResult,
} from "@/services/pdf/pdf-conversion-service";

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const mode = formData.get("mode")?.toString() as ConversionMode;

    if (!mode) {
      return NextResponse.json({ error: "Conversion mode is required." }, { status: 400 });
    }

    let result: ConversionResult;

    if (mode === "images-to-pdf") {
      const files = formData.getAll("files").filter((f): f is File => f instanceof File);
      if (files.length === 0) {
        return NextResponse.json({ error: "Upload at least one image file." }, { status: 400 });
      }
      const images = await Promise.all(
        files.map(async (f) => ({
          bytes: new Uint8Array(await f.arrayBuffer()),
          name: f.name,
        }))
      );
      const pageSize = (formData.get("pageSize")?.toString() || "a4") as "a4" | "letter" | "fit";
      const orientation = (formData.get("orientation")?.toString() || "portrait") as
        | "portrait"
        | "landscape";
      const marginPt = Number(formData.get("marginPt") || 24);
      const scaleMode = (formData.get("scaleMode")?.toString() || "contain") as "contain" | "fill";
      result = await convertImagesToPdf(images, { pageSize, orientation, marginPt, scaleMode });
    } else if (mode === "office-to-pdf") {
      const file = formData.get("file");
      if (!(file instanceof File)) {
        return NextResponse.json({ error: "Document file is required." }, { status: 400 });
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      result = await convertOfficeToPdf(bytes, file.name);
    } else {
      const file = formData.get("file");
      if (!(file instanceof File)) {
        return NextResponse.json({ error: "PDF file is required." }, { status: 400 });
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      const check = await validatePdfBytes(bytes);
      if (!check.valid) {
        return NextResponse.json({ error: check.message }, { status: 400 });
      }

      if (mode === "pdf-to-txt") {
        result = await convertPdfToTxt(bytes, file.name);
      } else if (mode === "pdf-to-jpg") {
        result = await convertPdfToImages(bytes, "jpg", file.name);
      } else if (mode === "pdf-to-png") {
        result = await convertPdfToImages(bytes, "png", file.name);
      } else if (mode === "pdf-to-docx") {
        result = await convertPdfToDocx(bytes, file.name);
      } else if (mode === "pdf-to-xlsx") {
        result = await convertPdfToXlsx(bytes, file.name);
      } else if (mode === "pdf-to-pptx") {
        result = await convertPdfToPptx(bytes, file.name);
      } else {
        return NextResponse.json({ error: `Unsupported conversion mode: ${mode}` }, { status: 400 });
      }
    }

    return new NextResponse(Buffer.from(result.bytes), {
      status: 200,
      headers: {
        "Content-Type": result.mimeType,
        "Content-Disposition": `attachment; filename="${result.fileName}"`,
        "X-Conversion-Notes": encodeURIComponent(result.notes),
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Conversion failed" },
      { status: 500 }
    );
  }
}
