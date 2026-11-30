import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const AUTH_SECRET = process.env.AUTH_SECRET || "dev-only-foliopdf-auth-secret-change-in-prod";
const DOWNLOAD_SECRET =
  process.env.DOWNLOAD_TOKEN_SECRET || "dev-only-foliopdf-download-secret-change-in-prod";

export const SESSION_COOKIE_NAME = "foliopdf_session";
export const GUEST_COOKIE_NAME = "foliopdf_guest";

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, original] = stored.split(":");
  if (!salt || !original) return false;
  const candidate = scryptSync(password, salt, 64);
  const target = Buffer.from(original, "hex");
  if (candidate.length !== target.length) return false;
  return timingSafeEqual(candidate, target);
}

interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  exp: number;
}

export function signSessionToken(payload: Omit<SessionPayload, "exp">, ttlSeconds = 60 * 60 * 24 * 7): string {
  const full: SessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const body = Buffer.from(JSON.stringify(full)).toString("base64url");
  const sig = createHmac("sha256", AUTH_SECRET).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = createHmac("sha256", AUTH_SECRET).update(body).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as SessionPayload;
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function signDownloadToken(
  params: { storedKey: string; documentId?: string; ownerKey: string },
  ttlSeconds = 900
): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const body = Buffer.from(JSON.stringify({ ...params, exp })).toString("base64url");
  const sig = createHmac("sha256", DOWNLOAD_SECRET).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifyDownloadToken(
  token: string | null
): { storedKey: string; documentId?: string; ownerKey: string; exp: number } | null {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = createHmac("sha256", DOWNLOAD_SECRET).update(body).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as {
      storedKey: string;
      documentId?: string;
      ownerKey: string;
      exp: number;
    };
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function getActorContext(): Promise<{
  userId: string | null;
  userEmail: string | null;
  userName: string | null;
  guestToken: string;
  ownerKey: string;
  isGuest: boolean;
}> {
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = verifySessionToken(sessionToken);

  let guestToken = cookieStore.get(GUEST_COOKIE_NAME)?.value ?? "";
  if (!guestToken) {
    guestToken = `guest_${randomBytes(12).toString("hex")}`;
  }

  if (session) {
    return {
      userId: session.userId,
      userEmail: session.email,
      userName: session.name,
      guestToken,
      ownerKey: `user:${session.userId}`,
      isGuest: false,
    };
  }

  return {
    userId: null,
    userEmail: null,
    userName: null,
    guestToken,
    ownerKey: `guest:${guestToken}`,
    isGuest: true,
  };
}
