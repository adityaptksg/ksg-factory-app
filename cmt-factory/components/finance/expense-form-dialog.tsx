"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { MoreHorizontal, Plus } from "lucide-react";
import { toast } from "sonner";
import { createExpense, deleteExpense, updateExpense } from "@/actions/finance";
import type { ExpenseCategory } from "@/lib/finance-labels";
import { toItems } from "@/lib/resources-labels";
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
import { useI18n } from "@/components/i18n-provider";

export type ExpenseFormValues = {
  id: string;
  expenseDate: string;
  category: string;
  description: string;
  paymentMethod: string | null;
  amount: number;
};

const FIELDS = ["expenseDate", "category", "description", "amount", "paymentMethod"];

function ExpenseFormDialog({
  expense, defaultDate, open, onOpenChange,
}: {
  expense?: ExpenseFormValues;
  defaultDate: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<FormError>(null);
  const category: ExpenseCategory =
    expense && expense.category in t.enums.expenseCategory ? (expense.category as ExpenseCategory) : "Utilities";

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    setError(null);
    start(async () => {
      const res = expense ? await updateExpense(expense.id, data) : await createExpense(data);
      if (!res.ok) {
        setError({ message: res.error, field: res.field });
        return;
      }
      toast.success(expense ? t.finance.expenseUpdated : t.finance.expenseAdded);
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
          <DialogTitle>{expense ? t.finance.editExpense : t.finance.addExpense}</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4" noValidate>
          <div className="grid grid-cols-2 gap-4">
            <Field id="expenseDate" label={t.common.date} error={error}>
              <Input id="expenseDate" name="expenseDate" type="date" defaultValue={expense?.expenseDate ?? defaultDate} />
            </Field>
            <Field id="category" label={t.finance.category} error={error}>
              <FormSelect id="category" name="category" defaultValue={category} items={toItems(t.enums.expenseCategory)} />
            </Field>
          </div>
          <Field id="description" label={t.common.description} error={error}>
            <Input id="description" name="description" defaultValue={expense?.description} placeholder={t.finance.expensePlaceholder} />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field id="amount" label={t.finance.amountIdr} error={error}>
              <Input
                id="amount" name="amount" type="number" min={0} step={1} inputMode="numeric"
                defaultValue={expense?.amount ?? ""} placeholder="1500000"
              />
            </Field>
            <Field id="paymentMethod" label={t.finance.methodOptional} error={error}>
              <Input id="paymentMethod" name="paymentMethod" defaultValue={expense?.paymentMethod ?? ""} placeholder={t.finance.methodPlaceholder} />
            </Field>
          </div>
          <FormLevelError error={error} fields={FIELDS} />
          <DialogFooter>
            <SubmitButton pending={pending}>{expense ? t.common.saveChanges : t.finance.addExpense}</SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AddExpenseButton({ defaultDate }: { defaultDate: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus />
        {t.finance.addExpenseButton}
      </Button>
      <ExpenseFormDialog defaultDate={defaultDate} open={open} onOpenChange={setOpen} />
    </>
  );
}

export function ExpenseRowActions({ expense }: { expense: ExpenseFormValues }) {
  const { t } = useI18n();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button variant="ghost" size="icon-sm" aria-label={t.common.actionsFor(expense.description)} />}
        >
          <MoreHorizontal />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => setEditOpen(true)}>{t.common.edit}</DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onClick={() => setDeleteOpen(true)}>{t.common.delete}</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ExpenseFormDialog expense={expense} defaultDate={expense.expenseDate} open={editOpen} onOpenChange={setEditOpen} />
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={t.finance.deleteExpenseTitle}
        description={t.finance.deleteExpense(expense.description)}
        confirmLabel={t.common.delete}
        successMessage={t.finance.expenseDeleted}
        onConfirm={() => deleteExpense(expense.id)}
      />
    </>
  );
}
