import { NextResponse } from "next/server";

import {
  createSessionToken,
  getAuthConfig,
  sessionCookieName,
  sessionTtlSeconds,
  verifyAdminCredentials,
} from "@/lib/auth";

export async function POST(request: Request) {
  const form = await request.formData();
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const nextPath = String(form.get("next") ?? "/");

  try {
    getAuthConfig();
  } catch {
    return NextResponse.redirect(new URL("/login?error=config", request.url));
  }

  const ok = await verifyAdminCredentials(email, password);
  if (!ok) {
    return NextResponse.redirect(new URL("/login?error=credentials", request.url));
  }

  const token = await createSessionToken(email);
  const destination = nextPath.startsWith("/") ? nextPath : "/";
  const response = NextResponse.redirect(new URL(destination, request.url));
  response.cookies.set(sessionCookieName(), token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: sessionTtlSeconds(),
  });
  return response;
}
