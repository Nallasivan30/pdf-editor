import { NextResponse } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/auth/crypto";

export async function POST() {
  const res = NextResponse.json({ loggedOut: true });
  res.cookies.delete(SESSION_COOKIE_NAME);
  return res;
}
