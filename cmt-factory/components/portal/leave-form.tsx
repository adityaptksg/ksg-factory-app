"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { sendJson } from "@/lib/api-client";
import { toItems } from "@/lib/resources-labels";
import { Input } from "@/components/ui/input";
import { Field, FormLevelError, FormSelect, SubmitButton, type FormError } from "@/components/resources/form-bits";
import { useI18n, useMessage } from "@/components/i18n-provider";

export function LeaveForm({ today }: { today: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useMessage<NonNullable<FormError>>();
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    setError(null);
    setPending(true);
    const res = await sendJson("/api/my-portal/leave", "POST", data, t);
    setPending(false);
    if (!res.ok) {
      setError({ message: res.error, field: res.field });
      return;
    }
    toast.success(t.portal.requestSent);
    form.current?.reset();
    setStartDate(today);
    setEndDate(today);
    router.refresh();
  }

  return (
    <form ref={form} onSubmit={submit} className="grid gap-4" noValidate>
      <Field id="leaveType" label={t.portal.leaveType} error={error}>
        <FormSelect id="leaveType" name="leaveType" defaultValue="SICK" items={toItems(t.enums.leaveType)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field id="startDate" label={t.common.startDate} error={error}>
          <Input
            id="startDate" name="startDate" type="date" className="h-11" value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              if (e.target.value > endDate) setEndDate(e.target.value);
            }}
          />
        </Field>
        <Field id="endDate" label={t.common.endDate} error={error}>
          <Input
            id="endDate" name="endDate" type="date" className="h-11" min={startDate} value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </Field>
      </div>
      <Field id="reason" label={t.common.reason} error={error}>
        <textarea
          id="reason"
          name="reason"
          rows={3}
          maxLength={500}
          className="w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        />
      </Field>
      <FormLevelError error={error} fields={["leaveType", "startDate", "endDate", "reason"]} />
      <div className="grid *:h-11"><SubmitButton pending={pending}>{t.portal.sendRequest}</SubmitButton></div>
    </form>
  );
}
