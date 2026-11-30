import { NextResponse } from "next/server";
import { z } from "zod";
import { getActorContext } from "@/lib/auth/crypto";
import { metadataRepo } from "@/lib/db";

const settingsSchema = z.object({
  defaultOcrLang: z.string().min(2).max(15).optional(),
  maxUploadMb: z.number().int().min(5).max(200).optional(),
  retentionHours: z.number().int().min(1).max(720).optional(),
  theme: z.enum(["light", "dark", "system"]).optional(),
});

export async function GET() {
  const actor = await getActorContext();
  if (!actor.userId) {
    return NextResponse.json({
      authenticated: false,
      settings: {
        defaultOcrLang: "eng",
        maxUploadMb: Number(process.env.GUEST_MAX_UPLOAD_MB || 25),
        retentionHours: Number(process.env.DOCUMENT_RETENTION_HOURS || 24),
        theme: "system",
      },
    });
  }

  const settings = await metadataRepo.getSettings(actor.userId);
  return NextResponse.json({ authenticated: true, settings });
}

export async function PUT(req: Request) {
  const actor = await getActorContext();
  if (!actor.userId) {
    return NextResponse.json(
      { error: "Sign in to save persistent account settings." },
      { status: 401 }
    );
  }

  const body = await req.json();
  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid settings payload." }, { status: 400 });
  }

  const updated = await metadataRepo.updateSettings(actor.userId, parsed.data);
  return NextResponse.json({ settings: updated });
}
