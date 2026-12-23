"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { updateSheetSettings } from "@/actions/line-balance";
import { Input } from "@/components/ui/input";
import { Field, FormLevelError, SubmitButton, type FormError } from "@/components/resources/form-bits";
import { useI18n, useMessage } from "@/components/i18n-provider";

const FIELDS = ["shiftHours", "efficiencyFactor"];

export function SheetSettingsForm({
  orderId, shiftHours, efficiencyFactor, canWrite,
}: {
  orderId: string;
  shiftHours: number;
  efficiencyFactor: number;
  canWrite: boolean;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useMessage<NonNullable<FormError>>();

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
      toast.success(t.lineBalance.settingsSaved);
      router.refresh();
    });
  }

  return (
    // key on values so the inputs reset when the server sends new settings
    <form key={`${shiftHours}-${efficiencyFactor}`} onSubmit={onSubmit} className="flex flex-wrap items-end gap-4" noValidate>
      <div className="w-36">
        <Field id="shiftHours" label={t.lineBalance.shiftHours} error={error}>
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
        <Field id="efficiencyFactor" label={t.lineBalance.efficiencyFactor} error={error}>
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
      {canWrite && <SubmitButton pending={pending}>{t.lineBalance.saveSettings}</SubmitButton>}
      <div className="basis-full">
        <FormLevelError error={error} fields={FIELDS} />
      </div>
    </form>
  );
}
