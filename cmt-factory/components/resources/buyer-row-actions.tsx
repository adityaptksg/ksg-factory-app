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

export function BuyerRowActions({ buyer, isActive }: { buyer: BuyerFormValues; isActive: boolean }) {
  const [editOpen, setEditOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button variant="ghost" size="icon-sm" aria-label={`Actions for ${buyer.name}`} />}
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

      <BuyerFormDialog buyer={buyer} open={editOpen} onOpenChange={setEditOpen} />
      <ConfirmDialog
        open={archiveOpen}
        onOpenChange={setArchiveOpen}
        title={`Archive ${buyer.name}?`}
        description="The buyer will be marked Inactive and hidden from new orders. Existing orders and invoices are kept."
        confirmLabel="Archive"
        successMessage="Buyer archived"
        onConfirm={() => archiveBuyer(buyer.id)}
      />
    </>
  );
}
