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

export function MachineRowActions({
  machine, workerOptions,
}: {
  machine: MachineFormValues;
  workerOptions: WorkerOption[];
}) {
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button variant="ghost" size="icon-sm" aria-label={`Actions for ${machine.code}`} />}
        >
          <MoreHorizontal />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => setEditOpen(true)}>Edit</DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onClick={() => setDeleteOpen(true)}>
            Delete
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
        title={`Delete ${machine.code}?`}
        description="This permanently deletes the machine. Production entries that used it keep their numbers but lose the machine link. This cannot be undone."
        confirmLabel="Delete"
        successMessage="Machine deleted"
        onConfirm={() => deleteMachine(machine.id)}
      />
    </>
  );
}
