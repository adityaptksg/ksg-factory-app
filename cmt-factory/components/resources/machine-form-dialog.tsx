"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { createMachine, updateMachine } from "@/actions/machines";
import { toItems, type MachineStatus, type MachineType } from "@/lib/resources-labels";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Field, FormLevelError, FormSelect, SubmitButton, type FormError } from "./form-bits";
import { useI18n } from "@/components/i18n-provider";

export type MachineFormValues = {
  id: string;
  code: string;
  name: string;
  type: MachineType;
  status: MachineStatus;
  location: string | null;
  assignedWorkerId: string | null;
};
export type WorkerOption = { id: string; name: string; employeeCode: string };

const FIELDS = ["code", "name", "type", "status", "location", "assignedWorkerId"];
const UNASSIGNED = "none"; // Select sentinel; sent to the server as "" (= no worker)

export function MachineFormDialog({
  machine, workerOptions, open, onOpenChange,
}: {
  machine?: MachineFormValues;
  workerOptions: WorkerOption[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<FormError>(null);

  const workerItems = [
    { value: UNASSIGNED, label: t.common.unassigned },
    ...workerOptions.map((w) => ({ value: w.id, label: `${w.name} (${w.employeeCode})` })),
  ];

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    if (data.assignedWorkerId === UNASSIGNED) data.assignedWorkerId = "";
    setError(null);
    start(async () => {
      const res = machine ? await updateMachine(machine.id, data) : await createMachine(data);
      if (!res.ok) {
        setError({ message: res.error, field: res.field });
        return;
      }
      toast.success(machine ? t.resources.machineUpdated : t.resources.machineAdded);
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
          <DialogTitle>{machine ? t.resources.editMachine : t.resources.addMachine}</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4" noValidate>
          <div className="grid grid-cols-2 gap-4">
            <Field id="code" label={t.common.code} error={error}>
              <Input id="code" name="code" defaultValue={machine?.code} placeholder="SN-02" />
            </Field>
            <Field id="name" label={t.common.name} error={error}>
              <Input id="name" name="name" defaultValue={machine?.name} placeholder={t.resources.machineNamePlaceholder} />
            </Field>
            <Field id="type" label={t.common.type} error={error}>
              <FormSelect
                id="type"
                name="type"
                defaultValue={machine?.type ?? "SINGLE_NEEDLE"}
                items={toItems(t.enums.machineType)}
              />
            </Field>
            <Field id="status" label={t.common.status} error={error}>
              <FormSelect
                id="status"
                name="status"
                defaultValue={machine?.status ?? "WORKING"}
                items={toItems(t.enums.machineStatus)}
              />
            </Field>
          </div>
          <Field id="location" label={t.common.location} error={error}>
            <Input id="location" name="location" defaultValue={machine?.location ?? ""} placeholder={t.resources.linePlaceholder} />
          </Field>
          <Field id="assignedWorkerId" label={t.resources.assignedWorkerField} error={error}>
            <FormSelect
              id="assignedWorkerId"
              name="assignedWorkerId"
              defaultValue={machine?.assignedWorkerId ?? UNASSIGNED}
              items={workerItems}
            />
          </Field>
          <FormLevelError error={error} fields={FIELDS} />
          <DialogFooter>
            <SubmitButton pending={pending}>{machine ? t.common.saveChanges : t.resources.addMachine}</SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AddMachineButton({ workerOptions }: { workerOptions: WorkerOption[] }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus />
        {t.resources.addMachineButton}
      </Button>
      <MachineFormDialog workerOptions={workerOptions} open={open} onOpenChange={setOpen} />
    </>
  );
}
