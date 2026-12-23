import { requireUser } from "@/lib/guards";
import { hasPermission, type Role } from "@/lib/permissions";
import { listWorkers } from "@/lib/data/workers";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { TableEmpty } from "@/components/empty-state";
import { AddWorkerButton } from "@/components/resources/worker-form-dialog";
import { WorkerRowActions } from "@/components/resources/worker-row-actions";
import { getI18n } from "@/lib/i18n/server";

export default async function WorkersPage() {
  const { t, f } = await getI18n();
  const session = await requireUser();
  const canWrite = await hasPermission(session.user.role as Role, "resources.write");
  // Projection: wage columns are not even selected for supervisors.
  const rows = await listWorkers(canWrite);

  return (
    <section aria-labelledby="workers-heading">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 id="workers-heading" className="text-lg font-medium">{t.resources.workers}</h2>
        {canWrite && <AddWorkerButton />}
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t.common.code}</TableHead>
            <TableHead>{t.common.name}</TableHead>
            <TableHead>{t.resources.skill}</TableHead>
            <TableHead>{t.common.status}</TableHead>
            {canWrite && <TableHead>{t.resources.wageType}</TableHead>}
            {canWrite && <TableHead className="text-right">{t.resources.wageRate}</TableHead>}
            {canWrite && <TableHead className="w-12"><span className="sr-only">{t.common.actions}</span></TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 && (
            <TableEmpty colSpan={canWrite ? 7 : 4} title={t.resources.noWorkers} hint={t.resources.noWorkersHint} />
          )}
          {rows.map((w) => {
            // Present only when the query selected them (canWrite).
            const wage = "wageRate" in w ? { wageType: w.wageType, wageRate: w.wageRate } : null;
            return (
              <TableRow key={w.id}>
                <TableCell className="font-mono text-xs">{w.employeeCode}</TableCell>
                <TableCell className="font-medium">{w.name}</TableCell>
                <TableCell>{w.skill || "—"}</TableCell>
                <TableCell>
                  <Badge variant={w.isActive ? "success" : "neutral"}>{w.isActive ? t.common.active : t.common.inactive}</Badge>
                </TableCell>
                {wage && (
                  <>
                    <TableCell>
                      <Badge variant="outline">{t.enums.wageType[wage.wageType]}</Badge>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{f.idr(wage.wageRate)}</TableCell>
                    <TableCell>
                      <WorkerRowActions
                        isActive={w.isActive}
                        worker={{
                          id: w.id,
                          employeeCode: w.employeeCode,
                          name: w.name,
                          skill: w.skill,
                          wageType: wage.wageType,
                          wageRate: wage.wageRate,
                        }}
                      />
                    </TableCell>
                  </>
                )}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </section>
  );
}
