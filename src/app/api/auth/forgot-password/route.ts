import { NextResponse } from "next/server";
import { z } from "zod";
import { hashPassword } from "@/lib/auth/crypto";
import { metadataRepo } from "@/lib/db";

const recoverSchema = z.object({
  email: z.string().email(),
  newPassword: z.string().min(8).max(128).optional(),
});

export async function POST(req: Request) {
  const body = await req.json();
  const parsed = recoverSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Provide a valid email address." }, { status: 400 });
  }

  const user = await metadataRepo.findUserByEmail(parsed.data.email);
  if (user && parsed.data.newPassword) {
    await metadataRepo.updateUserPassword(user.id, hashPassword(parsed.data.newPassword));
  }

  // Always return generic acknowledgement to prevent account enumeration
  return NextResponse.json({
    ok: true,
    message:
      "If an account exists for that email, recovery instructions have been processed.",
  });
}
