import { NextResponse } from "next/server";
import { getActorContext, signDownloadToken } from "@/lib/auth/crypto";
import { metadataRepo } from "@/lib/db";
import { deleteObject } from "@/services/storage-service";

function isOwner(
  doc: { userId: string | null; guestToken: string | null },
  actor: { userId: string | null; guestToken: string }
): boolean {
  if (actor.userId) return doc.userId === actor.userId;
  return Boolean(doc.guestToken && doc.guestToken === actor.guestToken);
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const actor = await getActorContext();
  const doc = await metadataRepo.getDocument(id);

  if (!doc || !isOwner(doc, actor)) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  const versions = await metadataRepo.getDocumentVersions(doc.id);
  const latestKey = versions[0]?.storedKey ?? doc.storedKey;
  const token = signDownloadToken({
    storedKey: latestKey,
    documentId: doc.id,
    ownerKey: actor.ownerKey,
  });

  return NextResponse.json({
    ...doc,
    versions: versions.map((v) => ({
      ...v,
      downloadUrl: `/api/pdf/${doc.id}/download?token=${encodeURIComponent(
        signDownloadToken({
          storedKey: v.storedKey,
          documentId: doc.id,
          ownerKey: actor.ownerKey,
        })
      )}`,
    })),
    downloadUrl: `/api/pdf/${doc.id}/download?token=${encodeURIComponent(token)}`,
  });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const actor = await getActorContext();
  const doc = await metadataRepo.getDocument(id);

  if (!doc || !isOwner(doc, actor)) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  const versions = await metadataRepo.getDocumentVersions(doc.id);
  for (const v of versions) {
    await deleteObject(v.storedKey);
  }
  await deleteObject(doc.storedKey);
  await metadataRepo.deleteDocument(doc.id);

  return NextResponse.json({ deleted: true });
}
