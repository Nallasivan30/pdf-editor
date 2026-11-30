import { NextResponse } from "next/server";
import { getActorContext, signDownloadToken } from "@/lib/auth/crypto";
import { metadataRepo } from "@/lib/db";
import { validatePdfBytes } from "@/lib/pdf/validation";
import { putObject } from "@/services/storage-service";

export async function POST(req: Request) {
  try {
    const actor = await getActorContext();
    const formData = await req.formData();
    const file = formData.get("file");
    const documentId = formData.get("documentId")?.toString();

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Edited PDF payload is required." }, { status: 400 });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const validation = await validatePdfBytes(bytes);
    if (!validation.valid) {
      return NextResponse.json({ error: validation.message }, { status: 400 });
    }

    const storedKey = await putObject("outputs", "pdf", bytes);

    if (documentId) {
      const existing = await metadataRepo.getDocument(documentId);
      if (
        existing &&
        ((actor.userId && existing.userId === actor.userId) ||
          (!actor.userId && existing.guestToken === actor.guestToken))
      ) {
        const ver = await metadataRepo.addDocumentVersion(
          existing.id,
          storedKey,
          bytes.byteLength,
          "edit_save"
        );
        const token = signDownloadToken({
          storedKey,
          documentId: existing.id,
          ownerKey: actor.ownerKey,
        });
        return NextResponse.json({
          documentId: existing.id,
          versionNumber: ver.versionNumber,
          fileSize: bytes.byteLength,
          downloadUrl: `/api/pdf/${existing.id}/download?token=${encodeURIComponent(token)}`,
        });
      }
    }

    return NextResponse.json({
      storedKey,
      fileSize: bytes.byteLength,
      pageCount: validation.pageCount,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Edit save failed" },
      { status: 500 }
    );
  }
}
