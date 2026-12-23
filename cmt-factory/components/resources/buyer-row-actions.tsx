"use client";

import { useState } from "react";
import { MoreHorizontal } from "lucide-react";
import { archiveBuyer } from "@/actions/buyers";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ConfirmDialog } from "./confirm-dialog";
import { BuyerFormDialog, type BuyerFormValues } from "./buyer-form-dialog";
import { useI18n } from "@/components/i18n-provider";

export function BuyerRowActions({ buyer, isActive }: { buyer: BuyerFormValues; isActive: boolean }) {
  const { t } = useI18n();
  const [editOpen, setEditOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button variant="ghost" size="icon-sm" aria-label={t.common.actionsFor(buyer.name)} />}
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

      <BuyerFormDialog buyer={buyer} open={editOpen} onOpenChange={setEditOpen} />
      <ConfirmDialog
        open={archiveOpen}
        onOpenChange={setArchiveOpen}
        title={t.resources.archiveTitle(buyer.name)}
        description={t.resources.archiveBuyer}
        confirmLabel={t.common.archive}
        successMessage={t.resources.buyerArchived}
        onConfirm={() => archiveBuyer(buyer.id)}
      />
    </>
  );
}
