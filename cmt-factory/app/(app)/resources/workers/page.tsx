import { requireUser } from "@/lib/guards";
import { hasPermission, type Role } from "@/lib/permissions";
import { listWorkers } from "@/lib/data/workers";
import { WAGE_TYPE_LABELS, formatIDR } from "@/lib/resources-labels";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { AddWorkerButton } from "@/components/resources/worker-form-dialog";
import { WorkerRowActions } from "@/components/resources/worker-row-actions";

export default async function WorkersPage() {
  const session = await requireUser();
  const canWrite = await hasPermission(session.user.role as Role, "resources.write");
  // Projection: wage columns are not even selected for supervisors.
  const rows = await listWorkers(canWrite);

  return (
    <section aria-labelledby="workers-heading">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 id="workers-heading" className="text-lg font-medium">Workers</h2>
        {canWrite && <AddWorkerButton />}
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Code</TableHead>
            <TableHead>Name</TableHead>
            <TableHead>Skill</TableHead>
            <TableHead>Status</TableHead>
            {canWrite && <TableHead>Wage Type</TableHead>}
            {canWrite && <TableHead className="text-right">Wage Rate</TableHead>}
            {canWrite && <TableHead className="w-12"><span className="sr-only">Actions</span></TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 && (
            <TableRow>
              <TableCell colSpan={canWrite ? 7 : 4} className="py-8 text-center text-muted-foreground">
                No workers yet.
              </TableCell>
            </TableRow>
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
                  <Badge variant={w.isActive ? "secondary" : "outline"}>{w.isActive ? "Active" : "Inactive"}</Badge>
                </TableCell>
                {wage && (
                  <>
                    <TableCell>
                      <Badge variant="outline">{WAGE_TYPE_LABELS[wage.wageType]}</Badge>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatIDR(wage.wageRate)}</TableCell>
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
