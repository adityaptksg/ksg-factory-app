/** The demo EMPLOYEE login, linked to demo worker W-001. Used by seed.ts and scripts/seed-employee.ts. */
import { eq } from "drizzle-orm";
import { db } from "./index";
import { user, workers } from "./schema";
import { auth } from "../auth";

export const TEST_EMPLOYEE = { email: "employee@cmt.local", password: "Employee12345!", workerCode: "W-001" };

/** Idempotent. The password is public, so it only runs on a demo database (one with the demo Owner). */
export async function seedTestEmployee(): Promise<string> {
  const { email, password, workerCode } = TEST_EMPLOYEE;
  const demoOwner = db.select({ id: user.id }).from(user).where(eq(user.email, "owner@cmt.local")).get();
  if (!demoOwner) throw new Error("Not a demo database: create employee accounts from Settings instead.");
  if (db.select({ id: user.id }).from(user).where(eq(user.email, email)).get()) return `${email} already exists`;

  const worker = db.select({ id: workers.id, name: workers.name }).from(workers).where(eq(workers.employeeCode, workerCode)).get();
  if (!worker) throw new Error(`Worker ${workerCode} not found.`);
  if (db.select({ id: user.id }).from(user).where(eq(user.workerId, worker.id)).get()) {
    return `${worker.name} (${workerCode}) already has an employee account`;
  }
  const { user: created } = await auth.api.createUser({ body: { email, password, name: worker.name, role: "EMPLOYEE" } });
  await db.update(user).set({ workerId: worker.id }).where(eq(user.id, created.id));
  return `${email} created, linked to ${worker.name} (${workerCode})`;
}
