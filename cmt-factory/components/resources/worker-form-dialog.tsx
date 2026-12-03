"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { createWorker, updateWorker } from "@/actions/workers";
import { WAGE_TYPE_LABELS, toItems, type WageType } from "@/lib/resources-labels";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Field, FormLevelError, FormSelect, SubmitButton, type FormError } from "./form-bits";

/** Only rendered for users with resources.write, so wage fields are always present. */
export type WorkerFormValues = {
  id: string;
  employeeCode: string;
  name: string;
  skill: string;
  wageType: WageType;
  wageRate: number;
};

const FIELDS = ["employeeCode", "name", "skill", "wageType", "wageRate"];

export function WorkerFormDialog({
  worker, open, onOpenChange,
}: {
  worker?: WorkerFormValues;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<FormError>(null);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    setError(null);
    start(async () => {
      const res = worker ? await updateWorker(worker.id, data) : await createWorker(data);
      if (!res.ok) {
        setError({ message: res.error, field: res.field });
        return;
      }
      toast.success(worker ? "Worker updated" : "Worker added");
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
          <DialogTitle>{worker ? "Edit worker" : "Add worker"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4" noValidate>
          <Field id="employeeCode" label="Employee code" error={error}>
            <Input id="employeeCode" name="employeeCode" defaultValue={worker?.employeeCode} placeholder="W-004" />
          </Field>
          <Field id="name" label="Name" error={error}>
            <Input id="name" name="name" defaultValue={worker?.name} placeholder="Full name" />
          </Field>
          <Field id="skill" label="Skill" error={error}>
            <Input id="skill" name="skill" defaultValue={worker?.skill} placeholder="e.g. Single needle" />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field id="wageType" label="Wage type" error={error}>
              <FormSelect
                id="wageType"
                name="wageType"
                defaultValue={worker?.wageType ?? "DAILY"}
                items={toItems(WAGE_TYPE_LABELS)}
              />
            </Field>
            <Field id="wageRate" label="Wage rate (IDR)" error={error}>
              <Input
                id="wageRate"
                name="wageRate"
                type="number"
                min={0}
                step={1}
                inputMode="numeric"
                defaultValue={worker?.wageRate ?? ""}
                placeholder="85000"
              />
            </Field>
          </div>
          <FormLevelError error={error} fields={FIELDS} />
          <DialogFooter>
            <SubmitButton pending={pending}>{worker ? "Save changes" : "Add worker"}</SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AddWorkerButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus />
        Add Worker
      </Button>
      <WorkerFormDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
