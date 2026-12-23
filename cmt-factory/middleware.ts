import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";
import { i18nFor } from "@/lib/i18n";
import { LOCALE_COOKIE, SIGNED_OUT_LOCALE, isLocale } from "@/lib/i18n/config";

// Role checks are NOT possible here (edge runtime,
// no SQLite access). Authorization happens in layouts and server actions.
// This layer only answers "is there a session cookie at all?".

const PUBLIC = ["/login", "/api/locale"]; // the language switch also works on the sign-in page

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLIC.some((p) => pathname.startsWith(p))) return NextResponse.next();
  if (!getSessionCookie(req)) {
    // API routes (e.g. /api/backup) and Server Action calls (POST with a Next-Action header)
    // answer 401 instead of redirecting: they are not page visits. Pages go to the login form.
    if (pathname.startsWith("/api/") || req.headers.has("next-action")) {
      const saved = req.cookies.get(LOCALE_COOKIE)?.value;
      const { t } = i18nFor(isLocale(saved) ? saved : SIGNED_OUT_LOCALE);
      return new NextResponse(t.errors.signInAgain, { status: 401, headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" } });
    }
    return NextResponse.redirect(new URL("/login", req.url));
  }
  return NextResponse.next();
}

// Public files the browser fetches without a session: the install manifest, service worker,
// offline page and app icons. They hold no data, and the browser must reach them before sign-in.
export const config = {
  matcher: [
    "/((?!api/auth|api/health|_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|offline.html|icons/|apple-icon).*)",
  ],
};
