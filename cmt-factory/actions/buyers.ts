"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { buyers } from "@/lib/db/schema";
import { assertPermission } from "@/lib/guards";
import { logAudit } from "@/lib/audit";
import { getI18n } from "@/lib/i18n/server";
import { notFound, toActionError, type ActionResult } from "@/lib/action-result";
import { buyerSchema, idSchema } from "@/lib/validation/resources";

// resources.write is OWNER/ADMIN only, so defaultCmtRate is always allowed here.

export async function createBuyer(input: unknown): Promise<ActionResult> {
  try {
    const session = await assertPermission("resources.write");
    const { t } = await getI18n();
    const data = buyerSchema(t).parse(input);
    const [row] = await db.insert(buyers).values(data).returning({ id: buyers.id });
    await logAudit(session, "buyer.create", "buyers", row.id, data);
    revalidatePath("/resources/buyers");
    return { ok: true };
  } catch (err) {
    return toActionError(err);
  }
}

export async function updateBuyer(id: unknown, input: unknown): Promise<ActionResult> {
  try {
    const session = await assertPermission("resources.write");
    const { t } = await getI18n();
    const buyerId = idSchema(t).parse(id);
    const data = buyerSchema(t).parse(input);
    const rows = await db
      .update(buyers)
      .set({
        name: data.name,
        // Explicit nulls so clearing a field in the form clears it in the DB.
        contactName: data.contactName ?? null,
        phone: data.phone ?? null,
        email: data.email ?? null,
        defaultCmtRate: data.defaultCmtRate ?? null,
        updatedAt: new Date(),
      })
      .where(eq(buyers.id, buyerId))
      .returning({ id: buyers.id });
    if (rows.length === 0) return notFound();
    await logAudit(session, "buyer.update", "buyers", buyerId, data);
    revalidatePath("/resources/buyers");
    return { ok: true };
  } catch (err) {
    return toActionError(err);
  }
}

export async function archiveBuyer(id: unknown): Promise<ActionResult> {
  try {
    const session = await assertPermission("resources.write");
    const { t } = await getI18n();
    const buyerId = idSchema(t).parse(id);
    const rows = await db
      .update(buyers)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(buyers.id, buyerId))
      .returning({ id: buyers.id });
    if (rows.length === 0) return notFound();
    await logAudit(session, "buyer.archive", "buyers", buyerId, { isActive: false });
    revalidatePath("/resources/buyers");
    return { ok: true };
  } catch (err) {
    return toActionError(err);
  }
}
