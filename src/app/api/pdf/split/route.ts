import { NextResponse } from "next/server";
import { validatePdfBytes } from "@/lib/pdf/validation";
import { splitPdf } from "@/services/pdf/pdf-split-service";

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const mode = (formData.get("mode")?.toString() || "ranges") as "ranges" | "every-n" | "extract";
    const ranges = formData.get("ranges")?.toString();
    const everyN = Number(formData.get("everyN") || 1);

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "PDF file is required." }, { status: 400 });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const check = await validatePdfBytes(bytes);
    if (!check.valid) {
      return NextResponse.json({ error: check.message }, { status: 400 });
    }

    const result = await splitPdf({
      bytes,
      mode,
      ranges,
      everyN,
      baseName: file.name,
    });

    return new NextResponse(Buffer.from(result.bytes), {
      status: 200,
      headers: {
        "Content-Type": result.isZip ? "application/zip" : "application/pdf",
        "Content-Disposition": `attachment; filename="${result.fileName}"`,
        "X-Part-Count": String(result.partCount),
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Split failed" },
      { status: 400 }
    );
  }
}
