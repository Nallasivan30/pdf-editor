import { NextResponse } from "next/server";
import { validatePdfBytes } from "@/lib/pdf/validation";
import { compressPdf, type CompressionPreset } from "@/services/pdf/pdf-compression-service";

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const preset = (formData.get("preset")?.toString() || "ebook") as CompressionPreset;

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "PDF file is required." }, { status: 400 });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const check = await validatePdfBytes(bytes);
    if (!check.valid) {
      return NextResponse.json({ error: check.message }, { status: 400 });
    }

    const result = await compressPdf(bytes, preset);
    const outName = `compressed-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;

    return new NextResponse(Buffer.from(result.bytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${outName}"`,
        "X-Original-Size": String(result.originalSize),
        "X-Compressed-Size": String(result.compressedSize),
        "X-Reduction-Percent": String(result.reductionPercent),
        "X-Compression-Engine": result.engine,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Compression failed" },
      { status: 500 }
    );
  }
}
