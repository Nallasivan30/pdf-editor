import { NextResponse } from "next/server";
import { getActorContext, GUEST_COOKIE_NAME, signDownloadToken } from "@/lib/auth/crypto";
import { metadataRepo } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { validatePdfBytes, validatePdfFileMeta } from "@/lib/pdf/validation";
import { sanitizeFilename } from "@/lib/utils";
import { cleanupExpiredDocuments, putObject } from "@/services/storage-service";

export async function POST(req: Request) {
  try {
    const actor = await getActorContext();
    const rate = checkRateLimit(`upload:${actor.ownerKey}`, 30, 60_000);
    if (!rate.allowed) {
      return NextResponse.json({ error: "Rate limit exceeded. Please wait a minute." }, { status: 429 });
    }

    // Background expired cleanup (non-blocking best-effort)
    void cleanupExpiredDocuments();

    const formData = await req.formData();
    const file = formData.get("file");
    const password = formData.get("password")?.toString();
    const parentDocumentId = formData.get("parentDocumentId")?.toString();

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No PDF file provided." }, { status: 400 });
    }

    const maxMb = actor.isGuest
      ? Number(process.env.GUEST_MAX_UPLOAD_MB || 25)
      : Number(process.env.MAX_UPLOAD_MB || 50);

    const metaValidation = validatePdfFileMeta(file, maxMb);
    if (!metaValidation.valid) {
      return NextResponse.json({ error: metaValidation.message, code: metaValidation.code }, { status: 400 });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const byteValidation = await validatePdfBytes(bytes, password);
    if (!byteValidation.valid) {
      return NextResponse.json(
        {
          error: byteValidation.message,
          code: byteValidation.code,
          isEncrypted: byteValidation.isEncrypted ?? false,
        },
        { status: 400 }
      );
    }

    const safeName = sanitizeFilename(file.name);
    const storedKey = await putObject("uploads", "pdf", bytes);

    // If saving a new version of an existing owned document
    if (parentDocumentId) {
      const existing = await metadataRepo.getDocument(parentDocumentId);
      if (
        existing &&
        ((actor.userId && existing.userId === actor.userId) ||
          (!actor.userId && existing.guestToken === actor.guestToken))
      ) {
        const version = await metadataRepo.addDocumentVersion(
          existing.id,
          storedKey,
          bytes.byteLength,
          "editor_export"
        );
        const token = signDownloadToken({
          storedKey,
          documentId: existing.id,
          ownerKey: actor.ownerKey,
        });
        return NextResponse.json({
          documentId: existing.id,
          versionNumber: version.versionNumber,
          pageCount: byteValidation.pageCount ?? existing.pageCount,
          downloadUrl: `/api/pdf/${existing.id}/download?token=${encodeURIComponent(token)}`,
        });
      }
    }

    const retentionHours = Number(process.env.DOCUMENT_RETENTION_HOURS || 24);
    const expiresAt = new Date(Date.now() + retentionHours * 3600 * 1000).toISOString();

    const doc = await metadataRepo.createDocument({
      userId: actor.userId,
      guestToken: actor.userId ? null : actor.guestToken,
      originalName: safeName,
      storedKey,
      mimeType: "application/pdf",
      fileSize: bytes.byteLength,
      pageCount: byteValidation.pageCount ?? 1,
      status: "READY",
      isEncrypted: Boolean(byteValidation.isEncrypted),
      expiresAt,
    });

    const token = signDownloadToken({
      storedKey: doc.storedKey,
      documentId: doc.id,
      ownerKey: actor.ownerKey,
    });

    const response = NextResponse.json({
      documentId: doc.id,
      originalName: doc.originalName,
      fileSize: doc.fileSize,
      pageCount: doc.pageCount,
      isEncrypted: doc.isEncrypted,
      downloadUrl: `/api/pdf/${doc.id}/download?token=${encodeURIComponent(token)}`,
    });

    if (actor.isGuest) {
      response.cookies.set(GUEST_COOKIE_NAME, actor.guestToken, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      });
    }

    return response;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Upload failed" },
      { status: 500 }
    );
  }
}
