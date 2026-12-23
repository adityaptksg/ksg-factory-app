import "server-only";
import { headers } from "next/headers";
import { forbidden, redirect, unauthorized } from "next/navigation";
import { cache } from "react";
import { auth } from "./auth";
import { hasPermission, type PermissionKey, type Role } from "./permissions";

export class ForbiddenError extends Error {}

export const getSession = cache(async () =>
  auth.api.getSession({ headers: await headers() }),
);

/** Where each role starts, and where it is sent back to from a page it may not open. */
export const homePath = (role: string | null | undefined) => (role === "EMPLOYEE" ? "/my-portal" : "/dashboard");

/**
 * First line of every management page and layout. EMPLOYEE accounts get HTTP 403, and
 * app/forbidden.tsx then sends the browser to /my-portal. Pages must call this themselves,
 * not rely on the layout: a crafted client-navigation request can skip layouts.
 */
export async function requireUser() {
  const s = await getSession();
  if (!s) redirect("/login");
  if (s.user.role === "EMPLOYEE") forbidden();
  return s;
}

/** Pages under /my-portal: EMPLOYEE only. */
export async function requireEmployee() {
  const s = await getSession();
  if (!s) redirect("/login");
  if (s.user.role !== "EMPLOYEE") forbidden();
  return s;
}

/** Pages under /timesheet: OWNER and ADMIN only; everyone else gets HTTP 403. */
export async function requireTimesheet() {
  const s = await getSession();
  if (!s) redirect("/login");
  if (!(await hasPermission(s.user.role as Role, "timesheet.view"))) forbidden();
  return s;
}

/**
 * For Server Actions. Throws ForbiddenError, which toActionError() reports as "Forbidden".
 * An EMPLOYEE gets a real HTTP 403 instead: no management action is ever theirs to call.
 */
export async function assertPermission(key: PermissionKey) {
  const s = await getSession();
  if (!s) throw new ForbiddenError("UNAUTHENTICATED");
  if (s.user.role === "EMPLOYEE") forbidden();
  if (!(await hasPermission(s.user.role as Role, key)))
    throw new ForbiddenError(`MISSING_PERMISSION:${key}`);
  return s;
}

/**
 * Pages and layouts under /finance and /settings. OWNER only — ADMIN and SUPERVISOR
 * get a real HTTP 403 (forbidden() renders app/forbidden.tsx), not a redirect.
 * Signed-out browsers are sent to /login: a page navigation needs the sign-in form,
 * and the redirect carries no page content.
 */
export async function requireOwner() {
  const s = await getSession();
  if (!s) redirect("/login");
  if (s.user.role !== "OWNER") forbidden();
  return s;
}

/**
 * First line of every Server Action in actions/finance.ts and actions/settings.ts.
 * Call it OUTSIDE any try/catch: unauthorized() / forbidden() throw framework errors that
 * Next turns into HTTP 401 (signed out) or 403 (signed in, not OWNER). Never redirects.
 */
export async function assertOwner() {
  const s = await getSession();
  if (!s) unauthorized();
  if (s.user.role !== "OWNER") forbidden();
  return s;
}
