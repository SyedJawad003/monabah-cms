import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { HttpError } from "@/lib/errors";

export const SESSION_COOKIE = "monabah_cms_session";
const SESSION_TTL_SECONDS = 60 * 60 * 12;

function sessionSecret() {
  const secret = process.env.CMS_SESSION_SECRET;
  if (!secret || secret.length < 32) return null;
  return secret;
}

export function configuredAdminPassword() {
  const password = process.env.CMS_ADMIN_PASSWORD;
  if (!password || password.length < 16 || !sessionSecret()) {
    throw new HttpError(
      503,
      "Admin sign-in is not configured. Set CMS_ADMIN_PASSWORD and CMS_SESSION_SECRET in .env.local.",
    );
  }
  return password;
}

export function passwordMatches(candidate: string, expected: string) {
  const candidateBuffer = Buffer.from(candidate);
  const expectedBuffer = Buffer.from(expected);
  return candidateBuffer.length === expectedBuffer.length &&
    timingSafeEqual(candidateBuffer, expectedBuffer);
}

export function createSessionToken() {
  const secret = sessionSecret();
  if (!secret) throw new HttpError(503, "CMS_SESSION_SECRET is not configured.");

  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const nonce = randomBytes(24).toString("base64url");
  const payload = `${expiresAt}.${nonce}`;
  const signature = createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

export function validSessionToken(token: string | undefined) {
  const secret = sessionSecret();
  if (!secret || !token) return false;

  const [expiresAt, nonce, signature, ...extra] = token.split(".");
  if (!expiresAt || !nonce || !signature || extra.length > 0) return false;
  if (!/^\d+$/.test(expiresAt) || Number(expiresAt) <= Math.floor(Date.now() / 1000)) {
    return false;
  }

  const expected = createHmac("sha256", secret)
    .update(`${expiresAt}.${nonce}`)
    .digest();
  let actual: Buffer;
  try {
    actual = Buffer.from(signature, "base64url");
  } catch {
    return false;
  }
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export async function isAuthenticated() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return validSessionToken(token);
}

export const sessionTtlSeconds = SESSION_TTL_SECONDS;
