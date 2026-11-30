import { NextResponse } from "next/server";
import { getActorContext, signDownloadToken } from "@/lib/auth/crypto";
import { metadataRepo } from "@/lib/db";

export async function GET() {
  const actor = await getActorContext();
  const docs = await metadataRepo.listDocumentsForActor({
    userId: actor.userId,
    guestToken: actor.guestToken,
  });

  const enriched = await Promise.all(
    docs.map(async (d) => {
      const versions = await metadataRepo.getDocumentVersions(d.id);
      const latestKey = versions[0]?.storedKey ?? d.storedKey;
      const token = signDownloadToken({
        storedKey: latestKey,
        documentId: d.id,
        ownerKey: actor.ownerKey,
      });
      return {
        ...d,
        versions: versions.map((v) => ({
          ...v,
          downloadUrl: `/api/pdf/${d.id}/download?token=${encodeURIComponent(
            signDownloadToken({
              storedKey: v.storedKey,
              documentId: d.id,
              ownerKey: actor.ownerKey,
            })
          )}`,
        })),
        downloadUrl: `/api/pdf/${d.id}/download?token=${encodeURIComponent(token)}`,
      };
    })
  );

  const usage = actor.userId ? await metadataRepo.getUsage(actor.userId) : null;

  return NextResponse.json({
    authenticated: !actor.isGuest,
    documents: enriched,
    usage,
  });
}
