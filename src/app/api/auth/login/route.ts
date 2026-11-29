import { NextResponse } from "next/server";

import {
  createSessionToken,
  getAuthConfig,
  sessionCookieName,
  sessionTtlSeconds,
} from "@/lib/auth";

export async function POST(request: Request) {
  const form = await request.formData();
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const nextPath = String(form.get("next") ?? "/");

  let config: { email: string; password: string };
  try {
    config = getAuthConfig();
  } catch {
    return NextResponse.redirect(new URL("/login?error=config", request.url));
  }

  if (email !== config.email || password !== config.password) {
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
