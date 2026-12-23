"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Calculator, Check, Loader2, Lock } from "lucide-react";
import { toast } from "sonner";
import { finalizePayroll, generatePayroll, markPayrollItemPaid, updatePayrollItem } from "@/actions/finance";
import type { ActionResult } from "@/lib/action-result";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TableCell, TableRow } from "@/components/ui/table";
import { ConfirmDialog } from "@/components/resources/confirm-dialog";
import { useI18n } from "@/components/i18n-provider";

function useAction() {
  const router = useRouter();
  const [pending, start] = useTransition();
  function run(action: () => Promise<ActionResult>, success: string, onError?: (msg: string) => void) {
    start(async () => {
      const res = await action();
      if (!res.ok) {
        toast.error(res.error);
        onError?.(res.error);
        return;
      }
      toast.success(success);
      router.refresh();
    });
  }
  return { pending, run };
}

export function GeneratePayrollButton({ start, end, recalculate }: { start: string; end: string; recalculate: boolean }) {
  const { t } = useI18n();
  const { pending, run } = useAction();
  return (
    <Button
      disabled={pending}
      onClick={() => run(() => generatePayroll(start, end), recalculate ? t.finance.recalculated : t.finance.generated)}
    >
      {pending ? <Loader2 className="animate-spin" /> : <Calculator />}
      {recalculate ? t.finance.recalculate : t.finance.generate}
    </Button>
  );
}

export function FinalizePayrollButton({ periodId }: { periodId: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Lock />
        {t.finance.finalizePeriod}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={t.finance.finalizeTitle}
        description={t.finance.finalizeText}
        confirmLabel={t.finance.finalize}
        successMessage={t.finance.finalized}
        onConfirm={() => finalizePayroll(periodId)}
      />
    </>
  );
}

export type PayrollRowItem = {
  id: string;
  workerName: string;
  employeeCode: string;
  wageType: "DAILY" | "PIECE_RATE";
  daysWorked: number;
  piecesMade: number;
  dailyRate: number;
  pieceRate: number;
  baseAmount: number;
  pieceAmount: number;
  bonus: number;
  deduction: number;
  netAmount: number;
  isPaid: boolean;
};

/** Bonus / deduction are editable only while the period is DRAFT; saved on blur or Enter. */
export function PayrollRow({ item, status }: { item: PayrollRowItem; status: "DRAFT" | "FINALIZED" | "PAID" }) {
  const { t, f } = useI18n();
  const { pending, run } = useAction();
  const [bonus, setBonus] = useState(String(item.bonus));
  const [deduction, setDeduction] = useState(String(item.deduction));
  const editable = status === "DRAFT";
  const daily = item.wageType === "DAILY";

  function save() {
    if (Number(bonus) === item.bonus && Number(deduction) === item.deduction) return;
    run(() => updatePayrollItem(item.id, bonus, deduction), t.finance.savedFor(item.workerName), () => {
      setBonus(String(item.bonus));
      setDeduction(String(item.deduction));
    });
  }
  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") e.currentTarget.blur();
  };

  return (
    <TableRow>
      <TableCell className="font-medium">
        {item.workerName}
        <span className="ml-2 font-mono text-xs text-muted-foreground">{item.employeeCode}</span>
        <div className="text-xs text-muted-foreground">{t.enums.wageType[item.wageType]}</div>
      </TableCell>
      <TableCell className="tabular-nums">
        {daily ? t.finance.days(f.number(item.daysWorked, 1)) : `${f.number(item.piecesMade, 0)} pcs`}
      </TableCell>
      <TableCell className="text-right tabular-nums">
        {f.idr(daily ? item.baseAmount : item.pieceAmount)}
        <div className="text-xs text-muted-foreground">
          {daily
            ? `${f.number(item.daysWorked, 1)} × ${f.idr(item.dailyRate)}`
            : `${f.number(item.piecesMade, 0)} × ${f.idr(item.pieceRate)}`}
        </div>
      </TableCell>
      <TableCell className="text-right">
        {editable ? (
          <Input
            aria-label={t.finance.bonusFor(item.workerName)}
            type="number" min={0} step={1} inputMode="numeric"
            className="ml-auto w-28 text-right tabular-nums"
            value={bonus} disabled={pending}
            onChange={(e) => setBonus(e.target.value)} onBlur={save} onKeyDown={onKeyDown}
          />
        ) : (
          <span className="tabular-nums">{f.idr(item.bonus)}</span>
        )}
      </TableCell>
      <TableCell className="text-right">
        {editable ? (
          <Input
            aria-label={t.finance.deductionFor(item.workerName)}
            type="number" min={0} step={1} inputMode="numeric"
            className="ml-auto w-28 text-right tabular-nums"
            value={deduction} disabled={pending}
            onChange={(e) => setDeduction(e.target.value)} onBlur={save} onKeyDown={onKeyDown}
          />
        ) : (
          <span className="tabular-nums">{f.idr(item.deduction)}</span>
        )}
      </TableCell>
      <TableCell className="text-right font-semibold tabular-nums">{f.idr(item.netAmount)}</TableCell>
      <TableCell>
        <Badge variant={item.isPaid ? "success" : "neutral"}>{item.isPaid ? t.finance.paid : t.finance.unpaid}</Badge>
      </TableCell>
      <TableCell className="text-right">
        {!item.isPaid && (
          <Button
            size="sm" variant="outline"
            disabled={pending || status === "DRAFT"}
            title={status === "DRAFT" ? t.finance.finalizeFirst : undefined}
            onClick={() => run(() => markPayrollItemPaid(item.id), t.finance.markedPaid(item.workerName))}
          >
            {pending ? <Loader2 className="animate-spin" /> : <Check />}
            {t.finance.markPaid}
          </Button>
        )}
      </TableCell>
    </TableRow>
  );
}
