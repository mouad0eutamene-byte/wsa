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
    // 303 so the browser follows with GET (default 307 would keep POST).
    return NextResponse.redirect(new URL("/login?error=config", request.url), 303);
  }

  const ok = await verifyAdminCredentials(email, password);
  if (!ok) {
    return NextResponse.redirect(new URL("/login?error=credentials", request.url), 303);
  }

  const token = await createSessionToken(email);
  const destination = nextPath.startsWith("/") ? nextPath : "/";
  const response = NextResponse.redirect(new URL(destination, request.url), 303);
  response.cookies.set(sessionCookieName(), token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: sessionTtlSeconds(),
  });
  return response;
}
