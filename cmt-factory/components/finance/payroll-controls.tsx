"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Calculator, Check, Loader2, Lock } from "lucide-react";
import { toast } from "sonner";
import { finalizePayroll, generatePayroll, markPayrollItemPaid, updatePayrollItem } from "@/actions/finance";
import type { ActionResult } from "@/lib/action-result";
import { formatNumber } from "@/lib/orders-labels";
import { formatIDR } from "@/lib/resources-labels";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TableCell, TableRow } from "@/components/ui/table";
import { ConfirmDialog } from "@/components/resources/confirm-dialog";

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
  const { pending, run } = useAction();
  return (
    <Button
      disabled={pending}
      onClick={() => run(() => generatePayroll(start, end), recalculate ? "Payroll recalculated" : "Payroll generated")}
    >
      {pending ? <Loader2 className="animate-spin" /> : <Calculator />}
      {recalculate ? "Recalculate Payroll" : "Generate Payroll"}
    </Button>
  );
}

export function FinalizePayrollButton({ periodId }: { periodId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Lock />
        Finalize Period
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Finalize this payroll period?"
        description="Bonuses and deductions will be locked and the period can no longer be recalculated. You can then mark workers as paid."
        confirmLabel="Finalize"
        successMessage="Payroll period finalized"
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
  const { pending, run } = useAction();
  const [bonus, setBonus] = useState(String(item.bonus));
  const [deduction, setDeduction] = useState(String(item.deduction));
  const editable = status === "DRAFT";
  const daily = item.wageType === "DAILY";

  function save() {
    if (Number(bonus) === item.bonus && Number(deduction) === item.deduction) return;
    run(() => updatePayrollItem(item.id, bonus, deduction), `Saved ${item.workerName}`, () => {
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
        <div className="text-xs text-muted-foreground">{daily ? "Daily" : "Piece-rate"}</div>
      </TableCell>
      <TableCell className="tabular-nums">
        {daily ? `${formatNumber(item.daysWorked, 1)} days` : `${formatNumber(item.piecesMade, 0)} pcs`}
      </TableCell>
      <TableCell className="text-right tabular-nums">
        {formatIDR(daily ? item.baseAmount : item.pieceAmount)}
        <div className="text-xs text-muted-foreground">
          {daily
            ? `${formatNumber(item.daysWorked, 1)} × ${formatIDR(item.dailyRate)}`
            : `${formatNumber(item.piecesMade, 0)} × ${formatIDR(item.pieceRate)}`}
        </div>
      </TableCell>
      <TableCell className="text-right">
        {editable ? (
          <Input
            aria-label={`Bonus for ${item.workerName}`}
            type="number" min={0} step={1} inputMode="numeric"
            className="ml-auto w-28 text-right tabular-nums"
            value={bonus} disabled={pending}
            onChange={(e) => setBonus(e.target.value)} onBlur={save} onKeyDown={onKeyDown}
          />
        ) : (
          <span className="tabular-nums">{formatIDR(item.bonus)}</span>
        )}
      </TableCell>
      <TableCell className="text-right">
        {editable ? (
          <Input
            aria-label={`Deduction for ${item.workerName}`}
            type="number" min={0} step={1} inputMode="numeric"
            className="ml-auto w-28 text-right tabular-nums"
            value={deduction} disabled={pending}
            onChange={(e) => setDeduction(e.target.value)} onBlur={save} onKeyDown={onKeyDown}
          />
        ) : (
          <span className="tabular-nums">{formatIDR(item.deduction)}</span>
        )}
      </TableCell>
      <TableCell className="text-right font-semibold tabular-nums">{formatIDR(item.netAmount)}</TableCell>
      <TableCell>
        <Badge variant={item.isPaid ? "secondary" : "outline"}>{item.isPaid ? "Paid" : "Unpaid"}</Badge>
      </TableCell>
      <TableCell className="text-right">
        {!item.isPaid && (
          <Button
            size="sm" variant="outline"
            disabled={pending || status === "DRAFT"}
            title={status === "DRAFT" ? "Finalize the period first" : undefined}
            onClick={() => run(() => markPayrollItemPaid(item.id), `${item.workerName} marked as paid`)}
          >
            {pending ? <Loader2 className="animate-spin" /> : <Check />}
            Mark Paid
          </Button>
        )}
      </TableCell>
    </TableRow>
  );
}
