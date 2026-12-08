import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

// Role checks are NOT possible here (edge runtime,
// no SQLite access). Authorization happens in layouts and server actions.
// This layer only answers "is there a session cookie at all?".

const PUBLIC = ["/login"];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLIC.some((p) => pathname.startsWith(p))) return NextResponse.next();
  if (!getSessionCookie(req)) {
    // API routes (e.g. /api/backup) answer 403 instead of redirecting to the login page.
    if (pathname.startsWith("/api/")) return new NextResponse("Forbidden", { status: 403 });
    return NextResponse.redirect(new URL("/login", req.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api/auth|_next/static|_next/image|favicon.ico).*)"],
};
