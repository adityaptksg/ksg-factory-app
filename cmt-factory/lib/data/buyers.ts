import "server-only";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { buyers } from "@/lib/db/schema";

/** defaultCmtRate is SENSITIVE: selected only when includePricing is true. */
export async function listBuyers(includePricing: boolean) {
  const base = {
    id: buyers.id,
    name: buyers.name,
    contactName: buyers.contactName,
    phone: buyers.phone,
    email: buyers.email,
    isActive: buyers.isActive,
    createdAt: buyers.createdAt,
  };
  const cols = includePricing
    ? { ...base, defaultCmtRate: buyers.defaultCmtRate }
    : base;
  return db.select(cols).from(buyers).orderBy(desc(buyers.createdAt), asc(buyers.name));
}

/** Buyer picker (orders form). Never selects pricing. */
export async function listBuyerOptions() {
  return db
    .select({ id: buyers.id, name: buyers.name })
    .from(buyers)
    .where(eq(buyers.isActive, true))
    .orderBy(asc(buyers.name));
}
