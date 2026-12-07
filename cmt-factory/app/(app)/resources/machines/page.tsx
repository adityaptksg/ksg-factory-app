import { requireUser } from "@/lib/guards";
import { hasPermission, type Role } from "@/lib/permissions";
import { listMachines } from "@/lib/data/machines";
import { listWorkerOptions } from "@/lib/data/workers";
import { MACHINE_STATUS_LABELS, MACHINE_TYPE_LABELS } from "@/lib/resources-labels";
import { Badge } from "@/components/ui/badge";
import { MACHINE_STATUS_TONES } from "@/lib/status-tones";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { TableEmpty } from "@/components/empty-state";
import { AddMachineButton } from "@/components/resources/machine-form-dialog";
import { MachineRowActions } from "@/components/resources/machine-row-actions";
import { MachineStatusSelect } from "@/components/resources/machine-status-select";

export default async function MachinesPage() {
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
        <h2 id="machines-heading" className="text-lg font-medium">Machines</h2>
        {canWrite && <AddMachineButton workerOptions={workerOptions} />}
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Code</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Assigned Worker</TableHead>
            {canWrite && <TableHead className="w-12"><span className="sr-only">Actions</span></TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 && (
            <TableEmpty colSpan={canWrite ? 5 : 4} title="No machines yet" hint="Add sewing machines to track their status and who runs them." />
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
              <TableCell>{MACHINE_TYPE_LABELS[m.type]}</TableCell>
              <TableCell>
                {canUpdateStatus ? (
                  <MachineStatusSelect machineId={m.id} code={m.code} status={m.status} />
                ) : (
                  <Badge variant={MACHINE_STATUS_TONES[m.status]}>{MACHINE_STATUS_LABELS[m.status]}</Badge>
                )}
              </TableCell>
              <TableCell>{m.assignedWorkerName ?? <span className="text-muted-foreground">Unassigned</span>}</TableCell>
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
