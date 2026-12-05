import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // better-sqlite3 is a native module and must not be bundled by the server compiler.
  serverExternalPackages: ["better-sqlite3"],
  // Enables forbidden(): unauthorized /finance and /settings requests get a real HTTP 403.
  experimental: { authInterrupts: true },
};

export default nextConfig;
