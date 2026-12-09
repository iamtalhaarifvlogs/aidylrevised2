import { createHmac, timingSafeEqual } from "node:crypto";

const USERNAME = "johnirving8901";
const PASSWORD = "devtest1!";
const SECRET = "aidyl-desk-session-v1";
const WINDOW_MS = 60 * 60 * 1000;
export const SESSION_COOKIE = "aidyl_desk";

function sign(expiresAt: number) {
  return createHmac("sha256", SECRET).update(String(expiresAt)).digest("hex");
}

function same(left: string, right: string) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function openSession(username: string, password: string) {
  if (!same(username, USERNAME) || !same(password, PASSWORD)) return null;
  const expiresAt = Date.now() + WINDOW_MS;
  return { token: `${expiresAt}.${sign(expiresAt)}`, expiresAt };
}

export function readSession(token: string | null | undefined) {
  if (!token) return null;
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return null;
  const expiresAt = Number(token.slice(0, dot));
  const sig = token.slice(dot + 1);
  if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) return null;
  if (!same(sig, sign(expiresAt))) return null;
  return { expiresAt };
}

export function cookieHeader(request: Request) {
  const raw = request.headers.get("cookie") ?? "";
  const part = raw.split(";").map((item) => item.trim()).find((item) => item.startsWith(`${SESSION_COOKIE}=`));
  if (!part) return null;
  try {
    return decodeURIComponent(part.slice(SESSION_COOKIE.length + 1));
  } catch {
    return null;
  }
}

export function sessionCookie(token: string, maxAge: number) {
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; Path=/; Max-Age=${maxAge}; SameSite=Lax`;
}

export function clearSessionCookie() {
  return `${SESSION_COOKIE}=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax`;
}
