"use client";

import type { Messages } from "@/lib/i18n";

export type ApiFailure = { ok: false; error: string; field?: string };

/** Sends JSON to one of the app's own APIs. Never throws: network failures come back as an error message. */
export async function sendJson<T extends object>(
  url: string, method: "POST" | "PATCH", body: unknown, t: Messages,
): Promise<({ ok: true } & T) | ApiFailure> {
  try {
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (res.status === 401) return { ok: false, error: t.errors.sessionEnded };
    return await res.json();
  } catch {
    return { ok: false, error: t.errors.noConnection };
  }
}
