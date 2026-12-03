"use client";

import { useState } from "react";
import { MoreHorizontal } from "lucide-react";
import { archiveWorker } from "@/actions/workers";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ConfirmDialog } from "./confirm-dialog";
import { WorkerFormDialog, type WorkerFormValues } from "./worker-form-dialog";

export function WorkerRowActions({ worker, isActive }: { worker: WorkerFormValues; isActive: boolean }) {
  const [editOpen, setEditOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button variant="ghost" size="icon-sm" aria-label={`Actions for ${worker.name}`} />}
        >
          <MoreHorizontal />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => setEditOpen(true)}>Edit</DropdownMenuItem>
          <DropdownMenuItem variant="destructive" disabled={!isActive} onClick={() => setArchiveOpen(true)}>
            Archive
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <WorkerFormDialog worker={worker} open={editOpen} onOpenChange={setEditOpen} />
      <ConfirmDialog
        open={archiveOpen}
        onOpenChange={setArchiveOpen}
        title={`Archive ${worker.name}?`}
        description="The worker will be marked Inactive and hidden from worker pickers. Their history is kept."
        confirmLabel="Archive"
        successMessage="Worker archived"
        onConfirm={() => archiveWorker(worker.id)}
      />
    </>
  );
}
