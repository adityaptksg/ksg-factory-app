import { apiError, handle, json, timesheetApi } from "@/lib/api-guard";
import { logAudit } from "@/lib/audit";
import { getI18n } from "@/lib/i18n/server";
import { decideLeave } from "@/lib/leave";
import { leaveDecisionSchema } from "@/lib/validation/portal";

export const dynamic = "force-dynamic";

/** OWNER and ADMIN only: approve or reject one pending leave request. */
export const PATCH = (req: Request, { params }: { params: Promise<{ id: string }> }) =>
  handle(async () => {
    const session = await timesheetApi();
    const { t } = await getI18n();
    const { id } = await params;
    const { decision, note } = leaveDecisionSchema(t).parse(await req.json());
    const result = decideLeave(id, decision, note, session.user.id, t);
    if (!result.ok) return apiError(result.status, result.error);
    await logAudit(session, `leave.${decision.toLowerCase()}`, "leave_requests", id, { note, keptDates: result.keptDates });
    return json({ ok: true, keptDates: result.keptDates });
  });
