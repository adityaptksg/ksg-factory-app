import { employeeApi, handle, json } from "@/lib/api-guard";
import { getClockState, getOwnLeave, getOwnOutput } from "@/lib/data/portal";
import { toDateInput } from "@/lib/orders-labels";

export const dynamic = "force-dynamic";

/** EMPLOYEE only: their own clock status, output and leave. */
export const GET = () =>
  handle(async () => {
    const { worker } = await employeeApi();
    const today = toDateInput(new Date());
    return json({
      today,
      worker: { name: worker.name, employeeCode: worker.employeeCode },
      clock: getClockState(worker.id, today),
      output: getOwnOutput(worker.id, today),
      leave: getOwnLeave(worker.id),
    });
  });
