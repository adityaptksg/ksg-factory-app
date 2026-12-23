import "server-only";
import { unstable_rethrow } from "next/navigation";
import { ZodError } from "zod";
import { ForbiddenError } from "@/lib/guards";
import type { Messages } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";

/**
 * `error` is ready to show, in the caller's language. `field` names the form input it belongs to,
 * when known. `forbidden` marks a missing permission, for callers with a more specific message.
 */
export type ActionResult = { ok: true } | { ok: false; error: string; field?: string; forbidden?: true };

function isUniqueViolation(err: unknown): boolean {
  // better-sqlite3 throws SqliteError; Drizzle may wrap it in `cause`.
  for (let e: unknown = err; e; e = (e as { cause?: unknown }).cause) {
    const code = (e as { code?: unknown }).code;
    if (typeof code === "string" && code.startsWith("SQLITE_CONSTRAINT_UNIQUE")) return true;
  }
  return false;
}

type Duplicate = (t: Messages) => { message: string; field?: string };

/** Maps any thrown error to a safe message in the caller's language. Raw errors never reach the client. */
export async function toActionError(
  err: unknown,
  duplicate: Duplicate = (t) => ({ message: t.errors.duplicateCode }),
): Promise<ActionResult> {
  // forbidden() / redirect() are framework control flow, not failures: let Next answer them.
  unstable_rethrow(err);
  const { t } = await getI18n();
  if (err instanceof ForbiddenError) return { ok: false, error: t.errors.forbidden, forbidden: true };
  if (err instanceof ZodError) {
    const issue = err.issues[0];
    const field = typeof issue?.path[0] === "string" ? issue.path[0] : undefined;
    return { ok: false, error: issue?.message ?? t.errors.invalidInput, ...(field ? { field } : {}) };
  }
  if (isUniqueViolation(err)) {
    const { message, field } = duplicate(t);
    return { ok: false, error: message, ...(field ? { field } : {}) };
  }
  console.error("[action]", err);
  return { ok: false, error: t.errors.unexpected };
}

export async function notFound(): Promise<ActionResult> {
  return { ok: false, error: (await getI18n()).t.errors.notFound };
}
