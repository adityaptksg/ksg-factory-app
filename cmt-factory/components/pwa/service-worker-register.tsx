"use client";

import { useEffect } from "react";

/**
 * Registers /sw.js so the app can be installed. Production only: in development the cached
 * build assets would get in the way of hot reload. Browsers only allow service workers on
 * HTTPS (or localhost), so on plain-HTTP LAN addresses this quietly does nothing.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator) || !window.isSecureContext) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch((err) => {
      console.warn("Service worker registration failed:", err);
    });
  }, []);
  return null;
}
