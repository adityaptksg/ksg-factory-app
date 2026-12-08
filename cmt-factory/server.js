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

app
  .prepare()
  .then(() => {
    const server = useHttps
      ? https.createServer({ key: fs.readFileSync(KEY), cert: fs.readFileSync(CERT) }, handle)
      : http.createServer(handle);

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
