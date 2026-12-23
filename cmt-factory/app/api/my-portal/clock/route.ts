import { apiError, employeeApi, handle, json } from "@/lib/api-guard";
import { getI18n } from "@/lib/i18n/server";
import { recordPunch } from "@/lib/time-clock";
import { punchSchema } from "@/lib/validation/portal";

export const dynamic = "force-dynamic";

/** EMPLOYEE only: clock in or out, for the worker linked to the signed-in account. */
export const POST = (req: Request) =>
  handle(async () => {
    const { userId, worker } = await employeeApi();
    const i18n = await getI18n();
    const input = punchSchema(i18n.t).parse(await req.json());
    const result = recordPunch({ userId, workerId: worker.id }, input, i18n);
    if (!result.ok) {
      const { status, error, code, distance } = result;
      return apiError(status, error, { code, distance });
    }
    return json(result);
  });
