"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { APIError } from "better-auth/api";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { factorySettings, user, workers } from "@/lib/db/schema";
import { FACTORY_SETTINGS_ID } from "@/lib/data/factory-settings";
import { assertOwner } from "@/lib/guards";
import { clearFailures, emailKey } from "@/lib/login-throttle";
import { logAudit } from "@/lib/audit";
import type { Messages } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { toActionError, type ActionResult } from "@/lib/action-result";
import { idSchema } from "@/lib/validation/resources";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "@/lib/password-policy";
import { createUserSchema, factorySettingsSchema, resetPasswordSchema, roleSchema } from "@/lib/validation/settings";

/*
 * OWNER-only. assertOwner() runs BEFORE the try/catch so any other role gets HTTP 403.
 * All user mutations go through Better Auth's admin API (auth.api.*), never the tables. The one
 * exception is user.worker_id, which Better Auth does not know about.
 */

/** Better Auth errors carry English messages, so they are translated by code; the rest goes through toActionError. */
async function toSettingsError(err: unknown, t: Messages, field?: string): Promise<ActionResult> {
  if (!(err instanceof APIError)) return toActionError(err);
  const code = String((err.body as { code?: unknown } | undefined)?.code ?? "");
  const label = t.common.password;
  if (code.startsWith("USER_ALREADY_EXISTS")) return { ok: false, error: t.settings.errEmailTaken, field: "email" };
  if (code === "PASSWORD_TOO_SHORT") return { ok: false, error: t.validation.minChars(label, MIN_PASSWORD_LENGTH), field };
  if (code === "PASSWORD_TOO_LONG") return { ok: false, error: t.validation.maxChars(label, MAX_PASSWORD_LENGTH), field };
  console.warn("[settings] rejected by Better Auth:", code || err.message);
  return { ok: false, error: t.errors.rejected };
}

/** An EMPLOYEE login needs an active worker that no other login uses. Returns an error, or null when fine. */
async function workerLinkError(t: Messages, workerId: unknown, forUserId?: string): Promise<ActionResult | null> {
  const fail = (error: string): ActionResult => ({ ok: false, error, field: "workerId" });
  if (typeof workerId !== "string" || !workerId) return fail(t.settings.errNeedWorker);
  const [worker] = await db.select({ isActive: workers.isActive }).from(workers).where(eq(workers.id, workerId)).limit(1);
  if (!worker?.isActive) return fail(t.settings.errInactiveWorker);
  const [linked] = await db.select({ id: user.id }).from(user).where(eq(user.workerId, workerId)).limit(1);
  if (linked && linked.id !== forUserId) return fail(t.settings.errWorkerTaken);
  return null;
}

export async function createUser(raw: unknown): Promise<ActionResult> {
  const session = await assertOwner();
  const { t } = await getI18n();
  try {
    const data = createUserSchema(t).parse(raw);
    const employee = data.role === "EMPLOYEE";
    const linkError = employee ? await workerLinkError(t, data.workerId) : null;
    if (linkError) return linkError;
    const h = await headers();
    const res = await auth.api.createUser({
      headers: h,
      body: { email: data.email, password: data.password, name: data.name, role: data.role },
    });
    if (employee) {
      try {
        await db.update(user).set({ workerId: data.workerId }).where(eq(user.id, res.user.id));
      } catch (err) {
        // Never leave a half-made account behind.
        await auth.api.removeUser({ headers: h, body: { userId: res.user.id } });
        throw err;
      }
    }
    await logAudit(session, "user.create", "user", res.user.id, {
      email: data.email, role: data.role, ...(employee ? { workerId: data.workerId } : {}),
    });
    revalidatePath("/settings");
    return { ok: true };
  } catch (err) {
    return toSettingsError(err, t);
  }
}

/** Also re-links an employee: same role, different worker. Any other role clears the link. */
export async function updateUserRole(userId: unknown, role: unknown, workerId?: unknown): Promise<ActionResult> {
  const session = await assertOwner();
  const { t } = await getI18n();
  try {
    const id = idSchema(t).parse(userId);
    const nextRole = roleSchema(t).parse(role);
    if (id === session.user.id) return { ok: false, error: t.settings.errSelf };
    const employee = nextRole === "EMPLOYEE";
    const linkError = employee ? await workerLinkError(t, workerId, id) : null;
    if (linkError) return linkError;
    await auth.api.setRole({ headers: await headers(), body: { userId: id, role: nextRole } });
    await db.update(user).set({ workerId: employee ? (workerId as string) : null }).where(eq(user.id, id));
    await logAudit(session, "user.set_role", "user", id, { role: nextRole, ...(employee ? { workerId } : {}) });
    revalidatePath("/settings");
    return { ok: true };
  } catch (err) {
    return toSettingsError(err, t);
  }
}

export async function resetUserPassword(userId: unknown, newPassword: unknown): Promise<ActionResult> {
  const session = await assertOwner();
  const { t } = await getI18n();
  try {
    const id = idSchema(t).parse(userId);
    const data = resetPasswordSchema(t).parse({ newPassword });
    await auth.api.setUserPassword({ headers: await headers(), body: { userId: id, newPassword: data.newPassword } });
    // A new password also lifts any sign-in lock from failed attempts on this account.
    const [target] = await db.select({ email: user.email }).from(user).where(eq(user.id, id)).limit(1);
    if (target) await clearFailures(emailKey(target.email));
    await logAudit(session, "user.reset_password", "user", id);
    return { ok: true };
  } catch (err) {
    return toSettingsError(err, t, "newPassword");
  }
}

/** Deactivate = Better Auth ban (also revokes the user's sessions); reactivate = unban. */
export async function toggleUserActive(userId: unknown, active: unknown): Promise<ActionResult> {
  const session = await assertOwner();
  const { t } = await getI18n();
  try {
    const id = idSchema(t).parse(userId);
    if (typeof active !== "boolean") return { ok: false, error: t.errors.invalidRequest };
    if (id === session.user.id) return { ok: false, error: t.settings.errSelf };
    const h = await headers();
    if (active) await auth.api.unbanUser({ headers: h, body: { userId: id } });
    else await auth.api.banUser({ headers: h, body: { userId: id, banReason: "Deactivated by owner" } });
    await logAudit(session, active ? "user.reactivate" : "user.deactivate", "user", id);
    revalidatePath("/settings");
    return { ok: true };
  } catch (err) {
    return toSettingsError(err, t);
  }
}

/** Factory location, clock-in radius and lateness rules used by /my-portal. */
export async function updateFactorySettings(raw: unknown): Promise<ActionResult> {
  const session = await assertOwner();
  const { t } = await getI18n();
  try {
    const data = factorySettingsSchema(t).parse(raw);
    const values = { ...data, updatedBy: session.user.id, updatedAt: new Date() };
    await db
      .insert(factorySettings)
      .values({ id: FACTORY_SETTINGS_ID, ...values })
      .onConflictDoUpdate({ target: factorySettings.id, set: values });
    await logAudit(session, "factory_settings.update", "factory_settings", FACTORY_SETTINGS_ID, data);
    revalidatePath("/settings");
    return { ok: true };
  } catch (err) {
    return toActionError(err);
  }
}
