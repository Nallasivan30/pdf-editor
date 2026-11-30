import { NextResponse } from "next/server";
import { validatePdfBytes } from "@/lib/pdf/validation";
import { redactPdfRegions, type RedactionRegion } from "@/services/pdf/pdf-redaction-service";

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const regionsRaw = formData.get("regions")?.toString() || "[]";

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "PDF file is required." }, { status: 400 });
    }

    const regions = JSON.parse(regionsRaw) as RedactionRegion[];
    if (!Array.isArray(regions) || regions.length === 0) {
      return NextResponse.json({ error: "Specify at least one redaction region." }, { status: 400 });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const check = await validatePdfBytes(bytes);
    if (!check.valid) {
      return NextResponse.json({ error: check.message }, { status: 400 });
    }

    const result = await redactPdfRegions(bytes, regions);

    return new NextResponse(Buffer.from(result.bytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="redacted-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}"`,
        "X-Redacted-Pages": result.redactedPages.join(","),
        "X-Redaction-Verified": String(result.verifiedTextFreeOnRedactedPages),
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Redaction failed" },
      { status: 500 }
    );
  }
}
