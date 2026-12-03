"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { MoreHorizontal, Plus } from "lucide-react";
import { toast } from "sonner";
import { createOperation, deleteOperation, updateOperation } from "@/actions/line-balance";
import { MACHINE_TYPE_LABELS, toItems, type MachineType } from "@/lib/resources-labels";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FormLevelError, FormSelect, SubmitButton, type FormError } from "@/components/resources/form-bits";
import { ConfirmDialog } from "@/components/resources/confirm-dialog";

export type WorkerOption = { id: string; name: string; employeeCode: string };

export type OperationFormValues = {
  id: string;
  name: string;
  machineType: MachineType;
  workerId: string | null;
  secondsPerPiece: number;
};

const FIELDS = ["name", "secondsPerPiece", "machineType", "workerId"];
const UNASSIGNED = "none"; // Select sentinel; sent to the server as "" (= no worker)
const MACHINE_ITEMS = toItems(MACHINE_TYPE_LABELS);

export function OperationFormDialog({
  orderId, operation, workerOptions, open, onOpenChange,
}: {
  orderId: string;
  operation?: OperationFormValues;
  workerOptions: WorkerOption[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<FormError>(null);

  const workerItems = [
    { value: UNASSIGNED, label: "Unassigned" },
    ...workerOptions.map((w) => ({ value: w.id, label: `${w.name} (${w.employeeCode})` })),
  ];

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    if (data.workerId === UNASSIGNED) data.workerId = "";
    setError(null);
    start(async () => {
      const res = operation ? await updateOperation(operation.id, data) : await createOperation(orderId, data);
      if (!res.ok) {
        setError({ message: res.error, field: res.field });
        return;
      }
      toast.success(operation ? "Operation updated" : "Operation added");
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
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{operation ? "Edit operation" : "Add operation"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4" noValidate>
          <Field id="name" label="Operation name" error={error}>
            <Input id="name" name="name" defaultValue={operation?.name} placeholder="e.g. Attach Cuff" />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field id="secondsPerPiece" label="Time (sec / pc)" error={error}>
              <Input
                id="secondsPerPiece"
                name="secondsPerPiece"
                type="number"
                min={1}
                step="any"
                inputMode="decimal"
                defaultValue={operation?.secondsPerPiece ?? ""}
                placeholder="45"
              />
            </Field>
            <Field id="machineType" label="Machine" error={error}>
              <FormSelect
                id="machineType"
                name="machineType"
                defaultValue={operation?.machineType ?? "SINGLE_NEEDLE"}
                items={MACHINE_ITEMS}
              />
            </Field>
          </div>
          <Field id="workerId" label="Worker" error={error}>
            <FormSelect
              id="workerId"
              name="workerId"
              defaultValue={operation?.workerId ?? UNASSIGNED}
              items={workerItems}
            />
          </Field>
          <FormLevelError error={error} fields={FIELDS} />
          <DialogFooter>
            <SubmitButton pending={pending}>{operation ? "Save changes" : "Add operation"}</SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AddOperationButton({ orderId, workerOptions }: { orderId: string; workerOptions: WorkerOption[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus />
        Add Operation
      </Button>
      <OperationFormDialog orderId={orderId} workerOptions={workerOptions} open={open} onOpenChange={setOpen} />
    </>
  );
}

export function OperationRowActions({
  orderId, operation, workerOptions,
}: {
  orderId: string;
  operation: OperationFormValues;
  workerOptions: WorkerOption[];
}) {
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button variant="ghost" size="icon-sm" aria-label={`Actions for ${operation.name}`} />}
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

      <OperationFormDialog
        orderId={orderId}
        operation={operation}
        workerOptions={workerOptions}
        open={editOpen}
        onOpenChange={setEditOpen}
      />
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={`Delete ${operation.name}?`}
        description="The operation will be removed from this line balance sheet. This cannot be undone."
        confirmLabel="Delete"
        successMessage="Operation deleted"
        onConfirm={() => deleteOperation(operation.id)}
      />
    </>
  );
}
