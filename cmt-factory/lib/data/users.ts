import "server-only";
import { and, asc, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { user, workers } from "@/lib/db/schema";

/** For /settings only (OWNER). */
export async function listUsers() {
  return db
    .select({
      id: user.id, name: user.name, email: user.email, role: user.role, banned: user.banned,
      workerId: user.workerId, workerName: workers.name, workerCode: workers.employeeCode,
    })
    .from(user)
    .leftJoin(workers, eq(user.workerId, workers.id))
    .orderBy(asc(user.name));
}

/** Active workers that no login is linked to yet, for the "Linked worker" picker. */
export async function listUnlinkedWorkers() {
  return db
    .select({ id: workers.id, name: workers.name, employeeCode: workers.employeeCode })
    .from(workers)
    .leftJoin(user, eq(user.workerId, workers.id))
    .where(and(eq(workers.isActive, true), isNull(user.id)))
    .orderBy(asc(workers.name));
}
