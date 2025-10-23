import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;

  // Protect dashboard routes with session-based authentication
  if (path.startsWith("/dashboard")) {
    // Check for authentication token/session
    const authToken = request.cookies.get("access_token")?.value;
    const sessionId = request.cookies.get("session_id")?.value;

    // If no authentication, redirect to login
    if (!authToken && !sessionId) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("redirect", path);
      return NextResponse.redirect(loginUrl);
    }

    // Additional check: prevent navigation from shared chat pages
    const referer = request.headers.get("referer");
    if (referer && referer.includes("/chat/shared/")) {
      return NextResponse.redirect(new URL("/", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: "/dashboard/:path*",
};
