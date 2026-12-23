"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { MoreHorizontal, Plus } from "lucide-react";
import { toast } from "sonner";
import { deleteProductionEntry, upsertProductionEntry } from "@/actions/production";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Field, FormLevelError, FormSelect, SubmitButton, type FormError } from "@/components/resources/form-bits";
import { ConfirmDialog } from "@/components/resources/confirm-dialog";
import type { ProductionOrderOption } from "./production-filters";
import { useI18n } from "@/components/i18n-provider";

export type EntryFormOptions = {
  workers: { id: string; name: string; employeeCode: string }[];
  orders: ProductionOrderOption[];
  operations: { id: string; orderId: string; name: string; targetOp: number }[];
  machines: { id: string; code: string; name: string }[];
};

export type EntryFormValues = {
  id: string;
  orderId: string;
  workerId: string;
  operationId: string | null;
  machineId: string | null;
  qtyStitched: number;
  qtyRework: number;
  qtyDefect: number;
  hoursWorked: number;
  notes: string | null;
};

const NONE = "none"; // Select sentinel; the server reads it as "not set"
const FIELDS = [
  "workerId", "orderId", "operationId", "machineId",
  "qtyStitched", "qtyRework", "qtyDefect", "hoursWorked", "notes",
];

export function EntryFormDialog({
  date, entry, options, defaultOrderId, open, onOpenChange,
}: {
  date: string;
  entry?: EntryFormValues;
  options: EntryFormOptions;
  defaultOrderId?: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t, f } = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<FormError>(null);
  const [orderId, setOrderId] = useState<string | null>(entry?.orderId ?? defaultOrderId ?? null);

  // An entry may belong to an order that is no longer active; keep it selectable when editing.
  const orderOptions =
    entry && !options.orders.some((o) => o.id === entry.orderId)
      ? [...options.orders, { id: entry.orderId, poNumber: t.production.currentOrder, styleCode: null }]
      : options.orders;
  const orderItems = orderOptions.map((o) => ({
    value: o.id,
    label: [o.poNumber, o.styleCode].filter(Boolean).join(" · "),
  }));
  const workerItems = options.workers.map((w) => ({ value: w.id, label: `${w.name} (${w.employeeCode})` }));
  const operationItems = [
    { value: NONE, label: t.production.generalNoTarget },
    ...options.operations
      .filter((op) => op.orderId === orderId)
      .map((op) => ({ value: op.id, label: t.production.opTarget(op.name, f.number(op.targetOp, 0)) })),
  ];
  const machineItems = [
    { value: NONE, label: t.common.none },
    ...options.machines.map((m) => ({ value: m.id, label: `${m.name} (${m.code})` })),
  ];

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = { ...Object.fromEntries(new FormData(e.currentTarget)), entryDate: date, orderId: orderId ?? "" };
    setError(null);
    start(async () => {
      const res = entry ? await upsertProductionEntry(data, entry.id) : await upsertProductionEntry(data);
      if (!res.ok) {
        setError({ message: res.error, field: res.field });
        return;
      }
      toast.success(entry ? t.production.entryUpdated : t.production.entrySaved);
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setError(null);
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{entry ? t.production.editEntry : t.production.addEntry}</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4" noValidate>
          <Field id="workerId" label={t.common.worker} error={error}>
            <FormSelect
              id="workerId"
              name="workerId"
              defaultValue={entry?.workerId}
              items={workerItems}
              placeholder={t.production.selectWorker}
            />
          </Field>
          <Field id="orderId" label={t.common.order} error={error}>
            <Select value={orderId} items={orderItems} onValueChange={(v) => setOrderId((v as string | null) ?? null)}>
              <SelectTrigger id="orderId" className="w-full">
                <SelectValue placeholder={t.production.selectOrder} />
              </SelectTrigger>
              <SelectContent>
                {orderItems.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field id="operationId" label={t.production.operationOptional} error={error}>
              {/* Remount when the order changes so a stale operation is never submitted. */}
              <FormSelect
                key={orderId ?? NONE}
                id="operationId"
                name="operationId"
                defaultValue={entry && entry.orderId === orderId ? (entry.operationId ?? NONE) : NONE}
                items={operationItems}
              />
            </Field>
            <Field id="machineId" label={t.production.machineOptional} error={error}>
              <FormSelect id="machineId" name="machineId" defaultValue={entry?.machineId ?? NONE} items={machineItems} />
            </Field>
          </div>
          <div className="grid grid-cols-4 gap-4">
            <Field id="qtyStitched" label={t.production.goodQtyField} error={error}>
              <Input id="qtyStitched" name="qtyStitched" type="number" min={0} step={1} inputMode="numeric" defaultValue={entry?.qtyStitched ?? ""} placeholder="0" />
            </Field>
            <Field id="qtyRework" label={t.common.rework} error={error}>
              <Input id="qtyRework" name="qtyRework" type="number" min={0} step={1} inputMode="numeric" defaultValue={entry?.qtyRework ?? ""} placeholder="0" />
            </Field>
            <Field id="qtyDefect" label={t.common.defect} error={error}>
              <Input id="qtyDefect" name="qtyDefect" type="number" min={0} step={1} inputMode="numeric" defaultValue={entry?.qtyDefect ?? ""} placeholder="0" />
            </Field>
            <Field id="hoursWorked" label={t.common.hours} error={error}>
              <Input id="hoursWorked" name="hoursWorked" type="number" min={0} max={24} step="any" inputMode="decimal" defaultValue={entry?.hoursWorked ?? 8} />
            </Field>
          </div>
          <Field id="notes" label={t.production.notesOptional} error={error}>
            <Input id="notes" name="notes" defaultValue={entry?.notes ?? ""} placeholder={t.production.notesPlaceholder} />
          </Field>
          {!entry && (
            <p className="text-xs text-muted-foreground">
              {t.production.upsertNote}
            </p>
          )}
          <FormLevelError error={error} fields={FIELDS} />
          <DialogFooter>
            <SubmitButton pending={pending}>{entry ? t.common.saveChanges : t.production.saveEntry}</SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AddEntryButton({
  date, options, defaultOrderId,
}: {
  date: string;
  options: EntryFormOptions;
  defaultOrderId: string | null;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus />
        {t.production.addEntryButton}
      </Button>
      {open && (
        <EntryFormDialog
          date={date}
          options={options}
          defaultOrderId={defaultOrderId}
          open={open}
          onOpenChange={setOpen}
        />
      )}
    </>
  );
}

export function EntryRowActions({
  date, entry, options, label,
}: {
  date: string;
  entry: EntryFormValues;
  options: EntryFormOptions;
  label: string;
}) {
  const { t } = useI18n();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={t.common.actionsFor(label)} />}>
          <MoreHorizontal />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => setEditOpen(true)}>{t.common.edit}</DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onClick={() => setDeleteOpen(true)}>
            {t.common.delete}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {editOpen && (
        <EntryFormDialog date={date} entry={entry} options={options} open={editOpen} onOpenChange={setEditOpen} />
      )}
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={t.production.deleteTitle(label)}
        description={t.production.deleteText}
        confirmLabel={t.common.delete}
        successMessage={t.production.entryDeleted}
        onConfirm={() => deleteProductionEntry(entry.id)}
      />
    </>
  );
}
