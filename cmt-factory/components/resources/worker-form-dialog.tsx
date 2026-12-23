"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { createWorker, updateWorker } from "@/actions/workers";
import { toItems, type WageType } from "@/lib/resources-labels";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Field, FormLevelError, FormSelect, SubmitButton, type FormError } from "./form-bits";
import { useI18n } from "@/components/i18n-provider";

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
  const { t } = useI18n();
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
      toast.success(worker ? t.resources.workerUpdated : t.resources.workerAdded);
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
          <DialogTitle>{worker ? t.resources.editWorker : t.resources.addWorker}</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4" noValidate>
          <Field id="employeeCode" label={t.resources.employeeCode} error={error}>
            <Input id="employeeCode" name="employeeCode" defaultValue={worker?.employeeCode} placeholder="W-004" />
          </Field>
          <Field id="name" label={t.common.name} error={error}>
            <Input id="name" name="name" defaultValue={worker?.name} placeholder={t.resources.fullName} />
          </Field>
          <Field id="skill" label={t.resources.skill} error={error}>
            <Input id="skill" name="skill" defaultValue={worker?.skill} placeholder={t.resources.skillPlaceholder} />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field id="wageType" label={t.resources.wageTypeField} error={error}>
              <FormSelect
                id="wageType"
                name="wageType"
                defaultValue={worker?.wageType ?? "DAILY"}
                items={toItems(t.enums.wageType)}
              />
            </Field>
            <Field id="wageRate" label={t.resources.wageRateField} error={error}>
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
            <SubmitButton pending={pending}>{worker ? t.common.saveChanges : t.resources.addWorker}</SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AddWorkerButton() {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus />
        {t.resources.addWorkerButton}
      </Button>
      <WorkerFormDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
