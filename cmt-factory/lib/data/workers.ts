import "server-only";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { workers } from "@/lib/db/schema";

/**
 * Wage fields are SENSITIVE. They are only selected when includeWages is true,
 * so a supervisor's RSC payload never contains them.
 */
export async function listWorkers(includeWages: boolean) {
  const base = {
    id: workers.id,
    employeeCode: workers.employeeCode,
    name: workers.name,
    skill: workers.skill,
    isActive: workers.isActive,
    createdAt: workers.createdAt,
  };
  const cols = includeWages
    ? { ...base, wageType: workers.wageType, wageRate: workers.wageRate }
    : base;
  return db.select(cols).from(workers).orderBy(desc(workers.createdAt), asc(workers.employeeCode));
}

export async function getWorker(id: string, includeWages: boolean) {
  const base = {
    id: workers.id,
    employeeCode: workers.employeeCode,
    name: workers.name,
    skill: workers.skill,
    isActive: workers.isActive,
  };
  const cols = includeWages
    ? { ...base, wageType: workers.wageType, wageRate: workers.wageRate }
    : base;
  return (await db.select(cols).from(workers).where(eq(workers.id, id)).limit(1))[0] ?? null;
}

export async function listWorkerOptions() {
  return db
    .select({ id: workers.id, name: workers.name, employeeCode: workers.employeeCode })
    .from(workers)
    .where(eq(workers.isActive, true))
    .orderBy(asc(workers.name));
}
