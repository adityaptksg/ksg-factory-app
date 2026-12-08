/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Production server for the factory LAN. `next start` cannot serve HTTPS, so this wraps
 * the built Next.js app in Node's own http/https server.
 *
 *   certs/key.pem + certs/cert.pem present -> HTTPS
 *   otherwise                              -> HTTP
 *
 * Listens on 0.0.0.0:3000 (override with HOST / PORT). Run `npm run build` first.
 */
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const https = require("node:https");

process.env.NODE_ENV = process.env.NODE_ENV || "production";

const HOST = process.env.HOST || "0.0.0.0";
const PORT = Number(process.env.PORT || 3000);
const KEY = path.join(__dirname, "certs", "key.pem");
const CERT = path.join(__dirname, "certs", "cert.pem");
const useHttps = fs.existsSync(KEY) && fs.existsSync(CERT);

// lib/auth.ts reads this to decide on Secure cookies. It always follows what this server
// actually serves: Secure cookies over plain HTTP would make sign-in impossible.
process.env.USE_HTTPS = useHttps ? "true" : "false";

const next = require("next");
const app = next({ dev: false, dir: __dirname, hostname: HOST, port: PORT });
const handle = app.getRequestHandler();

/**
 * Sign-in rate limits key on the client's IP, which Better Auth reads from X-Forwarded-For.
 * A browser can send that header itself (Next.js keeps it if present), so a guesser could
 * claim a new address on every attempt. Replace it with an address we trust:
 *   Railway: X-Real-IP, which Railway's edge sets to the caller's address
 *            (fallback: the last X-Forwarded-For entry, the one the edge added).
 *   LAN:     the TCP connection's own address. There is no proxy in front.
 * TRUST_PROXY=true opts in to the proxy rule behind another reverse proxy.
 */
const behindProxy =
  !!process.env.RAILWAY_PUBLIC_DOMAIN || !!process.env.RAILWAY_ENVIRONMENT || process.env.TRUST_PROXY === "true";

function firstHeader(value) {
  return (Array.isArray(value) ? value.join(",") : value || "").trim();
}

function trustedClientIp(req) {
  if (behindProxy) {
    const real = firstHeader(req.headers["x-real-ip"]);
    if (real && !real.includes(",")) return real;
    const hops = firstHeader(req.headers["x-forwarded-for"]).split(",").map((s) => s.trim()).filter(Boolean);
    if (hops.length > 0) return hops[hops.length - 1];
  }
  return req.socket.remoteAddress || "";
}

function handleWithTrustedIp(req, res) {
  const ip = trustedClientIp(req);
  if (ip) req.headers["x-forwarded-for"] = ip;
  else delete req.headers["x-forwarded-for"];
  return handle(req, res);
}

const servesHttps = useHttps || /^https:\/\//i.test(process.env.APP_URL || "") || !!process.env.RAILWAY_PUBLIC_DOMAIN;
if (process.env.NODE_ENV === "production" && !servesHttps) {
  console.warn(
    "WARNING: serving plain HTTP. Sign-in cookies cannot be marked Secure, so passwords and sessions " +
      "cross the network unencrypted. Run scripts/setup-https.bat to create certs/ and restart.",
  );
}

app
  .prepare()
  .then(() => {
    const server = useHttps
      ? https.createServer({ key: fs.readFileSync(KEY), cert: fs.readFileSync(CERT) }, handleWithTrustedIp)
      : http.createServer(handleWithTrustedIp);

    server.on("error", (err) => {
      if (err.code === "EADDRINUSE") {
        console.error(`Port ${PORT} is already in use. Is the factory app already running?`);
      } else {
        console.error("Server error:", err);
      }
      process.exit(1);
    });

    server.listen(PORT, HOST, () => {
      const scheme = useHttps ? "https" : "http";
      console.log(`> Factory app ready on ${scheme}://${HOST}:${PORT} (${useHttps ? "HTTPS, certs/ found" : "HTTP, no certs/ found"})`);
    });
  })
  .catch((err) => {
    console.error("Failed to start the factory app:", err);
    process.exit(1);
  });
