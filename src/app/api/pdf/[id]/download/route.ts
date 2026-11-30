import { NextResponse } from "next/server";
import { getActorContext, verifyDownloadToken } from "@/lib/auth/crypto";
import { metadataRepo } from "@/lib/db";
import { getObjectBytes } from "@/services/storage-service";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const url = new URL(req.url);
    const tokenParam = url.searchParams.get("token");
    const actor = await getActorContext();

    const verified = verifyDownloadToken(tokenParam);
    if (!verified || verified.ownerKey !== actor.ownerKey) {
      return NextResponse.json({ error: "Invalid or expired download token" }, { status: 403 });
    }

    const doc = await metadataRepo.getDocument(id);
    if (!doc) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    const bytes = await getObjectBytes(verified.storedKey);
    return new NextResponse(Buffer.from(bytes), {
      status: 200,
      headers: {
        "Content-Type": doc.mimeType || "application/pdf",
        "Content-Disposition": `attachment; filename="${doc.originalName}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Download failed" },
      { status: 404 }
    );
  }
}
