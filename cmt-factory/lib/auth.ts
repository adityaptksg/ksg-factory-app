import os from "node:os";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { admin } from "better-auth/plugins";
import { nextCookies } from "better-auth/next-js";
import { db } from "./db";
import * as schema from "./db/schema";
import { ac, roles } from "./auth-roles";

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
  emailAndPassword: { enabled: true, minPasswordLength: 8, requireEmailVerification: false },
  session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
  advanced: {
    // Secure cookies are only sent over HTTPS. On the LAN, server.js sets USE_HTTPS from
    // whether it actually started an HTTPS listener, so plain-HTTP access keeps working.
    // In the cloud, Railway serves the public https:// address and forwards to the app over
    // plain HTTP inside its network, so the public URL decides.
    useSecureCookies:
      process.env.NODE_ENV === "production" &&
      (process.env.USE_HTTPS === "true" || publicUrl?.startsWith("https://") === true),
  },
  plugins: [
    admin({ ac, roles, defaultRole: "SUPERVISOR", adminRoles: ["OWNER", "ADMIN"] }),
    nextCookies(), // MUST be last
  ],
});
