import "server-only";
import { asc } from "drizzle-orm";
import { db } from "@/lib/db";
import { user } from "@/lib/db/schema";

/** For /settings only (OWNER). */
export async function listUsers() {
  return db
    .select({ id: user.id, name: user.name, email: user.email, role: user.role, banned: user.banned })
    .from(user)
    .orderBy(asc(user.name));
}
