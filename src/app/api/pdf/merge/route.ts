import { NextResponse } from "next/server";
import { validatePdfBytes } from "@/lib/pdf/validation";
import { mergePdfs } from "@/services/pdf/pdf-merge-service";

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const files = formData.getAll("files").filter((f): f is File => f instanceof File);

    if (files.length < 2) {
      return NextResponse.json({ error: "Upload at least 2 PDF files to merge." }, { status: 400 });
    }

    const items = await Promise.all(
      files.map(async (f) => {
        const bytes = new Uint8Array(await f.arrayBuffer());
        const check = await validatePdfBytes(bytes);
        if (!check.valid) {
          throw new Error(`${f.name}: ${check.message}`);
        }
        return { bytes, fileName: f.name };
      })
    );

    const result = await mergePdfs(items);

    return new NextResponse(Buffer.from(result.bytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'attachment; filename="merged-foliopdf.pdf"',
        "X-Total-Pages": String(result.totalPages),
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Merge failed" },
      { status: 400 }
    );
  }
}
