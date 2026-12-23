import "server-only";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { getSession } from "@/lib/guards";
import { getLinkedWorker } from "@/lib/data/portal";
import { getI18n } from "@/lib/i18n/server";
import { hasPermission, type Role } from "@/lib/permissions";

/* Guards and JSON answers for the app's own route handlers. */

export const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export const apiError = (status: number, error: string, extra: Record<string, unknown> = {}) =>
  json({ ok: false, error, ...extra }, status);

/** Thrown by the guards below and turned into its response by handle(). */
class ApiReject extends Error {
  constructor(readonly response: NextResponse) { super("rejected"); }
}

const texts = async () => (await getI18n()).t;

async function session() {
  const s = await getSession();
  if (!s) throw new ApiReject(apiError(401, (await texts()).errors.signInAgain));
  return s;
}

/** EMPLOYEE only, with the worker their account is linked to. */
export async function employeeApi() {
  const s = await session();
  if (s.user.role !== "EMPLOYEE") throw new ApiReject(apiError(403, (await texts()).errors.forbidden));
  const worker = getLinkedWorker(s.user.id);
  if (!worker) throw new ApiReject(apiError(403, (await texts()).portal.notLinkedError));
  return { userId: s.user.id, worker };
}

/** OWNER and ADMIN only. */
export async function timesheetApi() {
  const s = await session();
  if (!(await hasPermission(s.user.role as Role, "timesheet.view"))) throw new ApiReject(apiError(403, (await texts()).errors.forbidden));
  return s;
}

/** Runs a handler and maps rejections, bad input and unexpected errors to safe JSON answers. */
export async function handle(fn: () => Promise<NextResponse>): Promise<NextResponse> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof ApiReject) return err.response;
    const { errors } = await texts();
    if (err instanceof SyntaxError) return apiError(400, errors.invalidRequest);
    if (err instanceof ZodError) {
      const issue = err.issues[0];
      const field = typeof issue?.path[0] === "string" ? issue.path[0] : undefined;
      return apiError(400, issue?.message ?? errors.invalidInput, field ? { field } : {});
    }
    console.error("[api]", err);
    return apiError(500, errors.unexpected);
  }
}
