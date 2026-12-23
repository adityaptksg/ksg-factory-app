"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { createOrder, updateOrder } from "@/actions/orders";
import { toDateInput } from "@/lib/orders-labels";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Field, FormLevelError, FormSelect, SubmitButton, type FormError } from "@/components/resources/form-bits";
import { useI18n } from "@/components/i18n-provider";

export type BuyerOption = { id: string; name: string };

/** cmtRate is present only when the page selected it (orders.pricing). */
export type OrderFormValues = {
  id: string;
  poNumber: string;
  buyerId: string;
  styleCode: string | null;
  quantity: number;
  isFabricReceived: boolean;
  deadline: Date | null;
  cmtRate?: number | null;
};

const FIELDS = ["poNumber", "buyerId", "styleCode", "quantity", "isFabricReceived", "deadline", "cmtRate"];

export function OrderFormDialog({
  order, buyerOptions, canSeePrices, open, onOpenChange,
}: {
  order?: OrderFormValues;
  buyerOptions: BuyerOption[];
  canSeePrices: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<FormError>(null);
  const buyerItems = buyerOptions.map((b) => ({ value: b.id, label: b.name }));

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    setError(null);
    start(async () => {
      const res = order ? await updateOrder(order.id, data) : await createOrder(data);
      if (!res.ok) {
        setError({ message: res.error, field: res.field });
        return;
      }
      toast.success(order ? t.orders.updated : t.orders.added);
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
          <DialogTitle>{order ? t.orders.editOne(order.poNumber) : t.orders.addPo}</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4" noValidate>
          <div className="grid grid-cols-2 gap-4">
            <Field id="poNumber" label={t.common.poNumberField} error={error}>
              <Input id="poNumber" name="poNumber" defaultValue={order?.poNumber} placeholder="PO-2024-002" />
            </Field>
            <Field id="buyerId" label={t.common.buyer} error={error}>
              <FormSelect
                id="buyerId"
                name="buyerId"
                defaultValue={order?.buyerId}
                items={buyerItems}
                placeholder={t.orders.selectBuyer}
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field id="styleCode" label={t.common.style} error={error}>
              <Input id="styleCode" name="styleCode" defaultValue={order?.styleCode ?? ""} placeholder={t.orders.stylePlaceholder} />
            </Field>
            <Field id="quantity" label={t.orders.quantityPcs} error={error}>
              <Input
                id="quantity"
                name="quantity"
                type="number"
                min={1}
                step={1}
                inputMode="numeric"
                defaultValue={order?.quantity ?? ""}
                placeholder="1000"
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field id="deadline" label={t.common.deadline} error={error}>
              <Input id="deadline" name="deadline" type="date" defaultValue={toDateInput(order?.deadline)} />
            </Field>
            {canSeePrices && (
              <Field id="cmtRate" label={t.orders.rateField} error={error}>
                <Input
                  id="cmtRate"
                  name="cmtRate"
                  type="number"
                  min={0}
                  step={1}
                  inputMode="numeric"
                  defaultValue={order?.cmtRate ?? ""}
                  placeholder="25000"
                />
              </Field>
            )}
          </div>
          <label htmlFor="isFabricReceived" className="flex items-center gap-2 text-sm font-medium">
            <input
              id="isFabricReceived"
              name="isFabricReceived"
              type="checkbox"
              defaultChecked={order?.isFabricReceived ?? false}
              className="size-4 accent-primary"
            />
            {t.orders.fabricReceived}
          </label>
          <FormLevelError error={error} fields={FIELDS} />
          <DialogFooter>
            <SubmitButton pending={pending}>{order ? t.common.saveChanges : t.orders.addPo}</SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AddOrderButton({ buyerOptions, canSeePrices }: { buyerOptions: BuyerOption[]; canSeePrices: boolean }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus />
        {t.orders.addPo}
      </Button>
      <OrderFormDialog open={open} onOpenChange={setOpen} buyerOptions={buyerOptions} canSeePrices={canSeePrices} />
    </>
  );
}

export function EditOrderButton({
  order, buyerOptions, canSeePrices,
}: {
  order: OrderFormValues;
  buyerOptions: BuyerOption[];
  canSeePrices: boolean;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)} aria-label={t.orders.editOne(order.poNumber)}>
        {t.common.edit}
      </Button>
      <OrderFormDialog
        order={order}
        open={open}
        onOpenChange={setOpen}
        buyerOptions={buyerOptions}
        canSeePrices={canSeePrices}
      />
    </>
  );
}
