import "server-only";
import { ZodError } from "zod";
import { ForbiddenError } from "@/lib/guards";

/** `field` names the form input an error belongs to, when known. */
export type ActionResult = { ok: true } | { ok: false; error: string; field?: string };

function isUniqueViolation(err: unknown): boolean {
  // better-sqlite3 throws SqliteError; Drizzle may wrap it in `cause`.
  for (let e: unknown = err; e; e = (e as { cause?: unknown }).cause) {
    const code = (e as { code?: unknown }).code;
    if (typeof code === "string" && code.startsWith("SQLITE_CONSTRAINT_UNIQUE")) return true;
  }
  return false;
}

/** Maps any thrown error to a safe, English message. Raw errors never reach the client. */
export function toActionError(
  err: unknown,
  duplicate: { message: string; field?: string } = { message: "A record with this code already exists." },
): ActionResult {
  if (err instanceof ForbiddenError) return { ok: false, error: "Forbidden" };
  if (err instanceof ZodError) {
    const issue = err.issues[0];
    const field = typeof issue?.path[0] === "string" ? issue.path[0] : undefined;
    return { ok: false, error: issue?.message ?? "Invalid input.", ...(field ? { field } : {}) };
  }
  if (isUniqueViolation(err)) {
    return { ok: false, error: duplicate.message, ...(duplicate.field ? { field: duplicate.field } : {}) };
  }
  console.error("[action]", err);
  return { ok: false, error: "Something went wrong. Please try again." };
}

export function notFound(): ActionResult {
  return { ok: false, error: "Record not found." };
}
