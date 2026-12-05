import "server-only";
import { headers } from "next/headers";
import { forbidden, redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "./auth";
import { hasPermission, type PermissionKey, type Role } from "./permissions";

export class ForbiddenError extends Error {}

export const getSession = cache(async () =>
  auth.api.getSession({ headers: await headers() }),
);

export async function requireUser() {
  const s = await getSession();
  if (!s) redirect("/login");
  return s;
}

export async function requireRole(roles: Role[]) {
  const s = await requireUser();
  if (!roles.includes(s.user.role as Role)) redirect("/dashboard?denied=1");
  return s;
}

/** Throws instead of redirecting — use in Server Actions and Route Handlers. */
export async function assertPermission(key: PermissionKey) {
  const s = await getSession();
  if (!s) throw new ForbiddenError("UNAUTHENTICATED");
  if (!(await hasPermission(s.user.role as Role, key)))
    throw new ForbiddenError(`MISSING_PERMISSION:${key}`);
  return s;
}

/**
 * Pages and layouts under /finance and /settings. OWNER only — ADMIN and SUPERVISOR
 * get a real HTTP 403 (forbidden() renders app/forbidden.tsx), not a redirect.
 */
export async function requireOwner() {
  const s = await getSession();
  if (!s) redirect("/login");
  if (s.user.role !== "OWNER") forbidden();
  return s;
}

/**
 * First line of every Server Action in actions/finance.ts and actions/settings.ts.
 * Call it OUTSIDE any try/catch: forbidden() throws a framework error that Next turns
 * into an HTTP 403 response for the action request. Never redirects.
 */
export async function assertOwner() {
  const s = await getSession();
  if (!s || s.user.role !== "OWNER") forbidden();
  return s;
}
