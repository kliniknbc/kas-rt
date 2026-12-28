import crypto from "node:crypto";
import { cookies } from "next/headers";
import { getSessionSecret, queryOne } from "./db";
import type { SessionUser, UserRole } from "./types";

export const SESSION_COOKIE_NAME = "kas_rt_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

interface TokenPayload {
  uid: number;
  exp: number;
}

async function sign(data: string): Promise<string> {
  const secret = await getSessionSecret();
  return crypto
    .createHmac("sha256", secret)
    .update(data)
    .digest("base64url");
}

export async function createSessionToken(userId: number): Promise<string> {
  const payload: TokenPayload = {
    uid: userId,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = await sign(encoded);
  return `${encoded}.${sig}`;
}

export async function verifySessionToken(
  token: string | undefined
): Promise<TokenPayload | null> {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = await sign(encoded);
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const payload = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as TokenPayload;
    if (typeof payload.uid !== "number" || typeof payload.exp !== "number") return null;
    if (Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const payload = await verifySessionToken(token);
  if (!payload) return null;

  const user = await queryOne<SessionUser>(
    "SELECT id, username, name, role, resident_id FROM public.users WHERE id = $1",
    [payload.uid]
  );

  if (!user) return null;

  return {
    id: Number(user.id),
    username: String(user.username),
    name: String(user.name),
    role: user.role,
    resident_id: user.resident_id == null ? null : Number(user.resident_id),
  };
}

export function canManageFinance(role: UserRole): boolean {
  return role === "admin" || role === "bendahara";
}

export function isAdmin(role: UserRole): boolean {
  return role === "admin";
}
