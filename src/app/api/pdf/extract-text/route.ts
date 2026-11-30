import { NextResponse } from "next/server";
import { validatePdfBytes } from "@/lib/pdf/validation";
import { extractServerPdfText } from "@/services/pdf/pdf-text-server-service";

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "PDF file is required." }, { status: 400 });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const validation = await validatePdfBytes(bytes);
    if (!validation.valid) {
      return NextResponse.json({ error: validation.message }, { status: 400 });
    }

    const pages = await extractServerPdfText(bytes);
    return NextResponse.json({
      fileName: file.name,
      pageCount: pages.length,
      pages,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Text extraction failed" },
      { status: 500 }
    );
  }
}
