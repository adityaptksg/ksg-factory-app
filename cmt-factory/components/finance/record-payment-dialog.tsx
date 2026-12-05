"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { recordInvoicePayment } from "@/actions/finance";
import { formatIDR } from "@/lib/resources-labels";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Field, FormLevelError, SubmitButton, type FormError } from "@/components/resources/form-bits";

const FIELDS = ["amount", "paymentNotes"];

export function RecordPaymentButton({
  orderId, poNumber, outstanding, disabledReason,
}: {
  orderId: string;
  poNumber: string;
  outstanding: number;
  disabledReason?: string;
}) {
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
      toast.success(`Payment recorded for ${poNumber}`);
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <>
      <Button size="sm" variant="outline" disabled={Boolean(disabledReason)} title={disabledReason} onClick={() => setOpen(true)}>
        Record Payment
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
            <DialogTitle>Record payment for {poNumber}</DialogTitle>
            <DialogDescription>Outstanding balance: {formatIDR(outstanding)}</DialogDescription>
          </DialogHeader>
          <form onSubmit={onSubmit} className="grid gap-4" noValidate>
            <Field id="amount" label="Amount to pay (IDR)" error={error}>
              <Input
                id="amount" name="amount" type="number" min={1} max={outstanding} step={1} inputMode="numeric"
                defaultValue={outstanding} autoFocus
              />
            </Field>
            <Field id="paymentNotes" label="Payment notes (optional)" error={error}>
              <Input id="paymentNotes" name="paymentNotes" placeholder="e.g. Bank transfer, reference 12345" />
            </Field>
            <FormLevelError error={error} fields={FIELDS} />
            <DialogFooter>
              <SubmitButton pending={pending}>Record payment</SubmitButton>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
