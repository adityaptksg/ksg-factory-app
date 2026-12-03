import "server-only";
import { asc, desc } from "drizzle-orm";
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
