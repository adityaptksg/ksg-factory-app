"use client";

import { useState } from "react";
import { MoreHorizontal } from "lucide-react";
import { deleteMachine } from "@/actions/machines";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ConfirmDialog } from "./confirm-dialog";
import { MachineFormDialog, type MachineFormValues, type WorkerOption } from "./machine-form-dialog";
import { useI18n } from "@/components/i18n-provider";

export function MachineRowActions({
  machine, workerOptions,
}: {
  machine: MachineFormValues;
  workerOptions: WorkerOption[];
}) {
  const { t } = useI18n();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button variant="ghost" size="icon-sm" aria-label={t.common.actionsFor(machine.code)} />}
        >
          <MoreHorizontal />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => setEditOpen(true)}>{t.common.edit}</DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onClick={() => setDeleteOpen(true)}>
            {t.common.delete}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <MachineFormDialog
        machine={machine}
        workerOptions={workerOptions}
        open={editOpen}
        onOpenChange={setEditOpen}
      />
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={t.resources.deleteTitle(machine.code)}
        description={t.resources.deleteMachine}
        confirmLabel={t.common.delete}
        successMessage={t.resources.machineDeleted}
        onConfirm={() => deleteMachine(machine.id)}
      />
    </>
  );
}
