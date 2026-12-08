"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { APIError } from "better-auth/api";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { user } from "@/lib/db/schema";
import { assertOwner } from "@/lib/guards";
import { clearFailures, emailKey } from "@/lib/login-throttle";
import { logAudit } from "@/lib/audit";
import { toActionError, type ActionResult } from "@/lib/action-result";
import { idSchema } from "@/lib/validation/resources";
import { createUserSchema, resetPasswordSchema, roleSchema } from "@/lib/validation/settings";

/*
 * OWNER-only. assertOwner() runs BEFORE the try/catch so any other role gets HTTP 403.
 * All user mutations go through Better Auth's admin API (auth.api.*), never the tables.
 */

const SELF_LOCKOUT = "You cannot demote or deactivate your own account.";

/** Better Auth errors carry English messages; everything else goes through toActionError. */
function toSettingsError(err: unknown, field?: string): ActionResult {
  if (err instanceof APIError) {
    const message = (err.body as { message?: string } | undefined)?.message ?? err.message;
    return { ok: false, error: message || "The request was rejected.", ...(field ? { field } : {}) };
  }
  return toActionError(err);
}

export async function createUser(raw: unknown): Promise<ActionResult> {
  const session = await assertOwner();
  try {
    const data = createUserSchema.parse(raw);
    const res = await auth.api.createUser({
      headers: await headers(),
      body: { email: data.email, password: data.password, name: data.name, role: data.role },
    });
    await logAudit(session, "user.create", "user", res.user.id, { email: data.email, role: data.role });
    revalidatePath("/settings");
    return { ok: true };
  } catch (err) {
    return toSettingsError(err, "email");
  }
}

export async function updateUserRole(userId: unknown, role: unknown): Promise<ActionResult> {
  const session = await assertOwner();
  try {
    const id = idSchema.parse(userId);
    const nextRole = roleSchema.parse(role);
    if (id === session.user.id) return { ok: false, error: SELF_LOCKOUT };
    await auth.api.setRole({ headers: await headers(), body: { userId: id, role: nextRole } });
    await logAudit(session, "user.set_role", "user", id, { role: nextRole });
    revalidatePath("/settings");
    return { ok: true };
  } catch (err) {
    return toSettingsError(err);
  }
}

export async function resetUserPassword(userId: unknown, newPassword: unknown): Promise<ActionResult> {
  const session = await assertOwner();
  try {
    const id = idSchema.parse(userId);
    const data = resetPasswordSchema.parse({ newPassword });
    await auth.api.setUserPassword({ headers: await headers(), body: { userId: id, newPassword: data.newPassword } });
    // A new password also lifts any sign-in lock from failed attempts on this account.
    const [target] = await db.select({ email: user.email }).from(user).where(eq(user.id, id)).limit(1);
    if (target) await clearFailures(emailKey(target.email));
    await logAudit(session, "user.reset_password", "user", id);
    return { ok: true };
  } catch (err) {
    return toSettingsError(err, "newPassword");
  }
}

/** Deactivate = Better Auth ban (also revokes the user's sessions); reactivate = unban. */
export async function toggleUserActive(userId: unknown, active: unknown): Promise<ActionResult> {
  const session = await assertOwner();
  try {
    const id = idSchema.parse(userId);
    if (typeof active !== "boolean") return { ok: false, error: "Invalid request." };
    if (id === session.user.id) return { ok: false, error: SELF_LOCKOUT };
    const h = await headers();
    if (active) await auth.api.unbanUser({ headers: h, body: { userId: id } });
    else await auth.api.banUser({ headers: h, body: { userId: id, banReason: "Deactivated by owner" } });
    await logAudit(session, active ? "user.reactivate" : "user.deactivate", "user", id);
    revalidatePath("/settings");
    return { ok: true };
  } catch (err) {
    return toSettingsError(err);
  }
}
