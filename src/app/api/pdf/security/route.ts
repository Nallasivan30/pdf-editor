import { NextResponse } from "next/server";
import { validatePdfBytes } from "@/lib/pdf/validation";
import {
  flattenPdf,
  protectPdfWithPassword,
  repairOrWebOptimizePdf,
  stripPdfMetadata,
  unlockPdfWithPassword,
} from "@/services/pdf/pdf-security-service";

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const action = formData.get("action")?.toString();

    if (!(file instanceof File) || !action) {
      return NextResponse.json({ error: "PDF file and action are required." }, { status: 400 });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const password = formData.get("password")?.toString() || "";
    const ownerPassword = formData.get("ownerPassword")?.toString() || undefined;
    const allowPrinting = formData.get("allowPrinting") !== "false";
    const allowModifying = formData.get("allowModifying") === "true";
    const allowCopying = formData.get("allowCopying") === "true";

    if (action !== "unlock" && action !== "repair") {
      const check = await validatePdfBytes(bytes);
      if (!check.valid) {
        return NextResponse.json({ error: check.message }, { status: 400 });
      }
    }

    let outBytes: Uint8Array;
    if (action === "protect") {
      if (!password) {
        return NextResponse.json({ error: "A password is required to protect the PDF." }, { status: 400 });
      }
      outBytes = await protectPdfWithPassword(bytes, {
        userPassword: password,
        ownerPassword,
        allowPrinting,
        allowModifying,
        allowCopying,
      });
    } else if (action === "unlock") {
      if (!password) {
        return NextResponse.json({ error: "Provide the authorized PDF password." }, { status: 400 });
      }
      outBytes = await unlockPdfWithPassword(bytes, password);
    } else if (action === "strip-metadata") {
      outBytes = await stripPdfMetadata(bytes);
    } else if (action === "flatten") {
      outBytes = await flattenPdf(bytes);
    } else if (action === "repair" || action === "web") {
      outBytes = await repairOrWebOptimizePdf(bytes, action);
    } else {
      return NextResponse.json({ error: `Unsupported action: ${action}` }, { status: 400 });
    }

    const safeBase = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    return new NextResponse(Buffer.from(outBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${action}-${safeBase}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Security/optimize operation failed" },
      { status: 400 }
    );
  }
}
