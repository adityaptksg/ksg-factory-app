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
import { useI18n } from "@/components/i18n-provider";

export function WorkerRowActions({ worker, isActive }: { worker: WorkerFormValues; isActive: boolean }) {
  const { t } = useI18n();
  const [editOpen, setEditOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button variant="ghost" size="icon-sm" aria-label={t.common.actionsFor(worker.name)} />}
        >
          <MoreHorizontal />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => setEditOpen(true)}>{t.common.edit}</DropdownMenuItem>
          <DropdownMenuItem variant="destructive" disabled={!isActive} onClick={() => setArchiveOpen(true)}>
            {t.common.archive}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <WorkerFormDialog worker={worker} open={editOpen} onOpenChange={setEditOpen} />
      <ConfirmDialog
        open={archiveOpen}
        onOpenChange={setArchiveOpen}
        title={t.resources.archiveTitle(worker.name)}
        description={t.resources.archiveWorker}
        confirmLabel={t.common.archive}
        successMessage={t.resources.workerArchived}
        onConfirm={() => archiveWorker(worker.id)}
      />
    </>
  );
}
