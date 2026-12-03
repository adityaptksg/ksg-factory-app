import "server-only";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { machines, workers } from "@/lib/db/schema";

/** No sensitive columns on machines; the join exposes only the worker's name. */
export async function listMachines() {
  return db
    .select({
      id: machines.id,
      code: machines.code,
      name: machines.name,
      type: machines.type,
      status: machines.status,
      location: machines.location,
      assignedWorkerId: machines.assignedWorkerId,
      assignedWorkerName: workers.name,
    })
    .from(machines)
    .leftJoin(workers, eq(machines.assignedWorkerId, workers.id))
    .orderBy(desc(machines.createdAt), asc(machines.code));
}
