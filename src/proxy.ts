import { NextResponse, type NextRequest } from "next/server";

import { sessionCookieName, verifySessionToken } from "@/lib/auth";

const PUBLIC_PATHS = new Set(["/login"]);

function isPublicPath(pathname: string, method: string) {
  if (
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/api/auth/") ||
    pathname === "/favicon.ico" ||
    pathname === "/manifest.webmanifest"
  ) {
    return true;
  }
  // Public branding for login / shell bootstrap (no secrets in response).
  if (pathname === "/api/platform-settings" && method === "GET") return true;
  return false;
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (isPublicPath(pathname, request.method)) return NextResponse.next();

  const rawToken = request.cookies.get(sessionCookieName())?.value;
  const email = rawToken ? await verifySessionToken(rawToken) : null;
  const loggedIn = Boolean(email);

  if (!loggedIn && !PUBLIC_PATHS.has(pathname)) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  if (loggedIn && pathname === "/login") {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|robots.txt|sitemap.xml).*)"],
};
