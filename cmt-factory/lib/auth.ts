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

const trustedOrigins = [
  ...new Set([
    "http://localhost:3000",
    "https://localhost:3000",
    process.env.BETTER_AUTH_URL || "",
    ...fromEnv(process.env.TRUSTED_LAN_IPS),
    ...ownLanOrigins(),
  ]),
].filter(Boolean);

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL,
  trustedOrigins,
  database: drizzleAdapter(db, { provider: "sqlite", schema }),
  emailAndPassword: { enabled: true, minPasswordLength: 8, requireEmailVerification: false },
  session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
  advanced: {
    // Secure cookies are only sent over HTTPS. server.js sets USE_HTTPS from whether it
    // actually started an HTTPS listener, so plain-HTTP LAN access keeps working.
    useSecureCookies: process.env.NODE_ENV === "production" && process.env.USE_HTTPS === "true",
  },
  plugins: [
    admin({ ac, roles, defaultRole: "SUPERVISOR", adminRoles: ["OWNER", "ADMIN"] }),
    nextCookies(), // MUST be last
  ],
});
