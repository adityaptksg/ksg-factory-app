import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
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
