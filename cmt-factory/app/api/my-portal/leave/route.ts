import { apiError, employeeApi, handle, json } from "@/lib/api-guard";
import { getI18n } from "@/lib/i18n/server";
import { createLeaveRequest } from "@/lib/leave";
import { toDateInput } from "@/lib/orders-labels";
import { leaveSchema } from "@/lib/validation/portal";

export const dynamic = "force-dynamic";

/** EMPLOYEE only: apply for leave, for the worker linked to the signed-in account. */
export const POST = (req: Request) =>
  handle(async () => {
    const { worker } = await employeeApi();
    const i18n = await getI18n();
    const data = leaveSchema(i18n.t, toDateInput(new Date())).parse(await req.json());
    const result = createLeaveRequest(worker.id, data, i18n);
    if (!result.ok) return apiError(409, result.error, { field: "startDate" });
    return json({ ok: true, id: result.id }, 201);
  });
