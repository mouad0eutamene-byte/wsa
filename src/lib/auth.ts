import { jwtVerify, SignJWT } from "jose";

import { verifyPassword } from "@/lib/platform/password";
import { getPlatformPasswordHash } from "@/lib/platform/repository";

const SESSION_COOKIE = "asa_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

function authSecret() {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    throw new Error("Missing AUTH_SECRET environment variable.");
  }
  return new TextEncoder().encode(secret);
}

export function getAuthConfig() {
  const email = process.env.AUTH_EMAIL;
  const password = process.env.AUTH_PASSWORD;
  if (!email || !password) {
    throw new Error("Missing AUTH_EMAIL or AUTH_PASSWORD environment variable.");
  }
  return { email, password };
}

/** Prefer DB password hash when set; otherwise AUTH_PASSWORD from env. */
export async function verifyAdminCredentials(email: string, password: string) {
  const config = getAuthConfig();
  if (email.trim().toLowerCase() !== config.email.trim().toLowerCase()) {
    return false;
  }
  const hash = await getPlatformPasswordHash();
  if (hash) return verifyPassword(password, hash);
  return password === config.password;
}

/**
 * Reset from login: current password, original AUTH_PASSWORD, or AUTH_RESET_SECRET.
 */
export async function canResetAdminPassword(email: string, recovery: string) {
  const config = getAuthConfig();
  if (email.trim().toLowerCase() !== config.email.trim().toLowerCase()) {
    return false;
  }
  if (!recovery) return false;
  if (await verifyAdminCredentials(email, recovery)) return true;
  if (recovery === config.password) return true;
  const resetSecret = process.env.AUTH_RESET_SECRET?.trim();
  if (resetSecret && recovery === resetSecret) return true;
  return false;
}

export async function createSessionToken(email: string) {
  return new SignJWT({ email })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(authSecret());
}

export async function verifySessionToken(token: string) {
  try {
    const { payload } = await jwtVerify(token, authSecret());
    return typeof payload.email === "string" ? payload.email : null;
  } catch {
    return null;
  }
}

export function sessionCookieName() {
  return SESSION_COOKIE;
}

export function sessionTtlSeconds() {
  return SESSION_TTL_SECONDS;
}
