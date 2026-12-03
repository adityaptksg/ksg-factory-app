"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { updateSheetSettings } from "@/actions/line-balance";
import { Input } from "@/components/ui/input";
import { Field, FormLevelError, SubmitButton, type FormError } from "@/components/resources/form-bits";

const FIELDS = ["shiftHours", "efficiencyFactor"];

export function SheetSettingsForm({
  orderId, shiftHours, efficiencyFactor, canWrite,
}: {
  orderId: string;
  shiftHours: number;
  efficiencyFactor: number;
  canWrite: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<FormError>(null);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setError(null);
    start(async () => {
      const res = await updateSheetSettings(orderId, fd.get("shiftHours"), fd.get("efficiencyFactor"));
      if (!res.ok) {
        setError({ message: res.error, field: res.field });
        return;
      }
      toast.success("Sheet settings saved");
      router.refresh();
    });
  }

  return (
    // key on values so the inputs reset when the server sends new settings
    <form key={`${shiftHours}-${efficiencyFactor}`} onSubmit={onSubmit} className="flex flex-wrap items-end gap-4" noValidate>
      <div className="w-36">
        <Field id="shiftHours" label="Shift hours" error={error}>
          <Input
            id="shiftHours"
            name="shiftHours"
            type="number"
            min={0.5}
            max={24}
            step={0.5}
            inputMode="decimal"
            defaultValue={shiftHours}
            disabled={!canWrite}
          />
        </Field>
      </div>
      <div className="w-36">
        <Field id="efficiencyFactor" label="Efficiency factor" error={error}>
          <Input
            id="efficiencyFactor"
            name="efficiencyFactor"
            type="number"
            min={0.05}
            max={1}
            step={0.05}
            inputMode="decimal"
            defaultValue={efficiencyFactor}
            disabled={!canWrite}
          />
        </Field>
      </div>
      {canWrite && <SubmitButton pending={pending}>Save settings</SubmitButton>}
      <div className="basis-full">
        <FormLevelError error={error} fields={FIELDS} />
      </div>
    </form>
  );
}
