import { NextResponse } from "next/server";
import { getActorContext } from "@/lib/auth/crypto";

export async function GET() {
  const actor = await getActorContext();
  return NextResponse.json({
    authenticated: !actor.isGuest,
    user: actor.isGuest
      ? null
      : { id: actor.userId, email: actor.userEmail, name: actor.userName },
  });
}
