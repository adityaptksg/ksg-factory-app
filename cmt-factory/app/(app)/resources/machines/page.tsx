import { requireUser } from "@/lib/guards";
import { hasPermission, type Role } from "@/lib/permissions";
import { listMachines } from "@/lib/data/machines";
import { listWorkerOptions } from "@/lib/data/workers";
import { Badge } from "@/components/ui/badge";
import { MACHINE_STATUS_TONES } from "@/lib/status-tones";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { TableEmpty } from "@/components/empty-state";
import { AddMachineButton } from "@/components/resources/machine-form-dialog";
import { MachineRowActions } from "@/components/resources/machine-row-actions";
import { MachineStatusSelect } from "@/components/resources/machine-status-select";
import { getI18n } from "@/lib/i18n/server";

export default async function MachinesPage() {
  const { t } = await getI18n();
  const session = await requireUser();
  const role = session.user.role as Role;
  const [canWrite, canUpdateStatus] = await Promise.all([
    hasPermission(role, "resources.write"),
    hasPermission(role, "resources.update_machine_status"),
  ]);
  const [rows, workerOptions] = await Promise.all([
    listMachines(),
    canWrite ? listWorkerOptions() : Promise.resolve([]),
  ]);

  return (
    <section aria-labelledby="machines-heading">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 id="machines-heading" className="text-lg font-medium">{t.resources.machines}</h2>
        {canWrite && <AddMachineButton workerOptions={workerOptions} />}
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t.common.code}</TableHead>
            <TableHead>{t.common.type}</TableHead>
            <TableHead>{t.common.status}</TableHead>
            <TableHead>{t.resources.assignedWorker}</TableHead>
            {canWrite && <TableHead className="w-12"><span className="sr-only">{t.common.actions}</span></TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 && (
            <TableEmpty colSpan={canWrite ? 5 : 4} title={t.resources.noMachines} hint={t.resources.noMachinesHint} />
          )}
          {rows.map((m) => (
            <TableRow key={m.id}>
              <TableCell>
                <div className="font-mono text-xs">{m.code}</div>
                <div className="text-xs text-muted-foreground">
                  {m.name}
                  {m.location ? ` · ${m.location}` : ""}
                </div>
              </TableCell>
              <TableCell>{t.enums.machineType[m.type]}</TableCell>
              <TableCell>
                {canUpdateStatus ? (
                  <MachineStatusSelect machineId={m.id} code={m.code} status={m.status} />
                ) : (
                  <Badge variant={MACHINE_STATUS_TONES[m.status]}>{t.enums.machineStatus[m.status]}</Badge>
                )}
              </TableCell>
              <TableCell>{m.assignedWorkerName ?? <span className="text-muted-foreground">{t.common.unassigned}</span>}</TableCell>
              {canWrite && (
                <TableCell>
                  <MachineRowActions
                    workerOptions={workerOptions}
                    machine={{
                      id: m.id,
                      code: m.code,
                      name: m.name,
                      type: m.type,
                      status: m.status,
                      location: m.location,
                      assignedWorkerId: m.assignedWorkerId,
                    }}
                  />
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </section>
  );
}
