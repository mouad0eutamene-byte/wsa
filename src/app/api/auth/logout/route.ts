import { NextResponse } from "next/server";

import { sessionCookieName } from "@/lib/auth";

export async function POST(request: Request) {
  // 303 so the browser follows with GET (default 307 would keep POST).
  const response = NextResponse.redirect(new URL("/login", request.url), 303);
  response.cookies.set(sessionCookieName(), "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return response;
}
