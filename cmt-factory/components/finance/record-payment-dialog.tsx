"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { recordInvoicePayment } from "@/actions/finance";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Field, FormLevelError, SubmitButton, type FormError } from "@/components/resources/form-bits";
import { useI18n } from "@/components/i18n-provider";

const FIELDS = ["amount", "paymentNotes"];

export function RecordPaymentButton({
  orderId, poNumber, outstanding, disabledReason,
}: {
  orderId: string;
  poNumber: string;
  outstanding: number;
  disabledReason?: string;
}) {
  const { t, f } = useI18n();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<FormError>(null);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    setError(null);
    start(async () => {
      const res = await recordInvoicePayment(orderId, data);
      if (!res.ok) {
        setError({ message: res.error, field: res.field });
        return;
      }
      toast.success(t.finance.recordedFor(poNumber));
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <>
      <Button size="sm" variant="outline" disabled={Boolean(disabledReason)} title={disabledReason} onClick={() => setOpen(true)}>
        {t.finance.recordPaymentButton}
      </Button>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!next) setError(null);
          setOpen(next);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t.finance.recordFor(poNumber)}</DialogTitle>
            <DialogDescription>{t.finance.outstanding(f.idr(outstanding))}</DialogDescription>
          </DialogHeader>
          <form onSubmit={onSubmit} className="grid gap-4" noValidate>
            <Field id="amount" label={t.finance.amountToPay} error={error}>
              <Input
                id="amount" name="amount" type="number" min={1} max={outstanding} step={1} inputMode="numeric"
                defaultValue={outstanding} autoFocus
              />
            </Field>
            <Field id="paymentNotes" label={t.finance.notesOptional} error={error}>
              <Input id="paymentNotes" name="paymentNotes" placeholder={t.finance.notesPlaceholder} />
            </Field>
            <FormLevelError error={error} fields={FIELDS} />
            <DialogFooter>
              <SubmitButton pending={pending}>{t.finance.recordPayment}</SubmitButton>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
