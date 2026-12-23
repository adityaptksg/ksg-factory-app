import os from "node:os";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware, getIP, isAPIError } from "better-auth/api";
import { admin } from "better-auth/plugins";
import { nextCookies } from "better-auth/next-js";
import { eq } from "drizzle-orm";
import { db } from "./db";
import * as schema from "./db/schema";
import { ac, roles } from "./auth-roles";
import { MIN_PASSWORD_LENGTH, MAX_PASSWORD_LENGTH } from "./password-policy";
import {
  LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE, LOCALE_PICK_COOKIE, effectiveLocale, isLocale,
} from "./i18n/config";
import {
  LOGIN_LIMITS, clearFailures, emailKey, ipKey, lockRemainingMs, recordFailure, retryMessage, retryMinutes,
} from "./login-throttle";

const PORT = process.env.PORT || "3000";

/** Comma-separated list from env, e.g. TRUSTED_LAN_IPS="https://192.168.1.100:3000,http://192.168.1.100:3000". */
const fromEnv = (value: string | undefined) =>
  (value ?? "").split(",").map((s) => s.trim()).filter(Boolean);

/**
 * The PC's own LAN addresses. Tablets reach the app through these, so their Origin header
 * is one of them. Trusting the server's own addresses is equivalent to trusting baseURL;
 * any other origin is still rejected by Better Auth's CSRF check.
 */
const ownLanOrigins = () =>
  Object.values(os.networkInterfaces())
    .flat()
    .filter((i): i is os.NetworkInterfaceInfo => !!i && i.family === "IPv4" && !i.internal)
    .flatMap((i) => [`http://${i.address}:${PORT}`, `https://${i.address}:${PORT}`]);

/**
 * LAN_IP from .env.local: the PC's fixed LAN address that tablets use. Trusted on both
 * schemes, because USE_HTTPS follows whether certs/ exists (server.js), not the .env file.
 */
const lanIp = process.env.LAN_IP?.trim();
const lanOrigins = lanIp ? [`http://${lanIp}:${PORT}`, `https://${lanIp}:${PORT}`] : [];

/** "app.example.com" or "https://app.example.com/" -> "https://app.example.com". */
const toOrigin = (value: string | undefined) => {
  const v = value?.trim();
  if (!v) return undefined;
  return (/^https?:\/\//i.test(v) ? v : `https://${v}`).replace(/\/+$/, "");
};

/**
 * The app's public web address in the cloud. APP_URL is the one you set on Railway
 * (your own domain or the Railway one); RAILWAY_PUBLIC_DOMAIN is filled in by Railway itself.
 * Unset on the factory laptop, where BETTER_AUTH_URL and the LAN addresses apply instead.
 */
const appUrl = toOrigin(process.env.APP_URL);
const railwayUrl = toOrigin(process.env.RAILWAY_PUBLIC_DOMAIN);
const publicUrl = appUrl ?? railwayUrl;

const baseURL = appUrl ?? (process.env.BETTER_AUTH_URL?.trim() || undefined) ?? railwayUrl;

const trustedOrigins = [
  ...new Set([
    "http://localhost:3000",
    "https://localhost:3000",
    process.env.BETTER_AUTH_URL || "",
    appUrl ?? "",
    railwayUrl ?? "",
    ...lanOrigins,
    ...fromEnv(process.env.TRUSTED_LAN_IPS),
    ...ownLanOrigins(),
  ]),
].filter(Boolean);

export const auth = betterAuth({
  baseURL,
  trustedOrigins,
  database: drizzleAdapter(db, { provider: "sqlite", schema }),
  emailAndPassword: {
    enabled: true,
    // No public sign-up: staff accounts are created only by the Owner (Settings -> Users,
    // which calls the admin API). POST /api/auth/sign-up/email answers 400.
    disableSignUp: true,
    minPasswordLength: MIN_PASSWORD_LENGTH,
    maxPasswordLength: MAX_PASSWORD_LENGTH,
    requireEmailVerification: false,
  },
  session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
  // Per-address flood guard on every auth endpoint, on in every environment. Better Auth's
  // counter resets only after `window` quiet seconds, so its sign-in default (3) would block
  // a factory whose tablets share one public address at shift change. Password guessing is
  // capped by the failed-attempt lockout in the hooks below, not by this limit.
  rateLimit: {
    enabled: true,
    customRules: { "/sign-in/email": { window: 10, max: 10 } },
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path === "/sign-in/email") {
        const wait = await lockRemainingMs(throttleKeys(ctx));
        if (wait > 0) {
          throw new APIError("TOO_MANY_REQUESTS", {
            message: retryMessage(wait), code: "TOO_MANY_FAILED_ATTEMPTS",
            minutes: retryMinutes(wait), // the sign-in page words it in the visitor's language
          });
        }
      }
      // The admin create-user endpoint checks only the maximum length; apply the minimum too.
      if (ctx.path === "/admin/create-user") {
        const password = (ctx.body as { password?: unknown } | undefined)?.password;
        if (typeof password === "string" && password.length < MIN_PASSWORD_LENGTH) {
          throw new APIError("BAD_REQUEST", {
            message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
            code: "PASSWORD_TOO_SHORT",
          });
        }
      }
    }),
    after: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/sign-in/email") return;
      const email = (ctx.body as { email?: unknown } | undefined)?.email;
      if (typeof email !== "string") return;
      const returned = ctx.context.returned;
      if (isAPIError(returned)) {
        // 401 = wrong email or password. Other errors (banned account, bad input) are not guesses.
        if (returned.statusCode !== 401) return;
        await recordFailure(emailKey(email), LOGIN_LIMITS.account.maxFailures);
        const ip = clientIp(ctx);
        if (ip) await recordFailure(ipKey(ip), LOGIN_LIMITS.address.maxFailures);
      } else {
        await clearFailures(emailKey(email));
        rememberLocale(ctx);
      }
    }),
  },
  advanced: {
    // Secure cookies are only sent over HTTPS. On the LAN, server.js sets USE_HTTPS from
    // whether it actually started an HTTPS listener, so plain-HTTP access keeps working.
    // In the cloud, Railway serves the public https:// address and forwards to the app over
    // plain HTTP inside its network, so the public URL decides.
    useSecureCookies:
      process.env.NODE_ENV === "production" &&
      (process.env.USE_HTTPS === "true" || publicUrl?.startsWith("https://") === true),
    // Pinned rather than left to library defaults: scripts can never read the session
    // cookie, and other sites cannot send it along with their own POSTs.
    defaultCookieAttributes: { httpOnly: true, sameSite: "lax", path: "/" },
  },
  plugins: [
    // Only the OWNER may use Better Auth's admin API (create users, set roles, reset passwords,
    // ban, impersonate). ADMIN must not: it could otherwise promote itself to OWNER.
    admin({ ac, roles, defaultRole: "SUPERVISOR", adminRoles: ["OWNER"] }),
    nextCookies(), // MUST be last
  ],
});

type HookCtx = Parameters<Parameters<typeof createAuthMiddleware>[0]>[0];

/** Client address as Better Auth resolves it (server.js puts a trusted value in X-Forwarded-For). */
function clientIp(ctx: HookCtx): string | null {
  const source = ctx.request ?? ctx.headers;
  return source ? getIP(source, ctx.context.options) : null;
}

/**
 * After a successful sign-in: a language picked on the sign-in page becomes the user's own, and
 * the device cookie follows the user, so the previous person's language never carries over.
 */
function rememberLocale(ctx: HookCtx) {
  const signedIn = ctx.context.newSession?.user;
  if (!signedIn) return;
  const { user } = schema;
  const row = db.select({ role: user.role, preferred: user.preferredLocale }).from(user).where(eq(user.id, signedIn.id)).get();
  const picked = ctx.getCookie(LOCALE_PICK_COOKIE);
  if (isLocale(picked)) {
    db.update(user).set({ preferredLocale: picked }).where(eq(user.id, signedIn.id)).run();
    ctx.setCookie(LOCALE_PICK_COOKIE, "", { path: "/", sameSite: "lax", httpOnly: true, maxAge: 0 });
  }
  const locale = isLocale(picked) ? picked : effectiveLocale(row?.preferred, row?.role);
  ctx.setCookie(LOCALE_COOKIE, locale, { path: "/", sameSite: "lax", maxAge: LOCALE_COOKIE_MAX_AGE });
}

function throttleKeys(ctx: HookCtx): string[] {
  const email = (ctx.body as { email?: unknown } | undefined)?.email;
  const ip = clientIp(ctx);
  return [typeof email === "string" ? emailKey(email) : null, ip ? ipKey(ip) : null].filter(
    (k): k is string => k !== null,
  );
}
