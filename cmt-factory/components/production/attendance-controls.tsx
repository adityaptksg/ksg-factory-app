"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { upsertAttendance } from "@/actions/attendance";
import { ATTENDANCE_TOGGLE, type AttendanceStatus, type AttendanceToggle } from "@/lib/production-labels";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TableCell } from "@/components/ui/table";
import { useI18n } from "@/components/i18n-provider";

const ACTIVE_CLASS: Record<AttendanceToggle, string> = {
  PRESENT: "bg-emerald-600 text-white hover:bg-emerald-600/90",
  LATE: "bg-amber-500 text-white hover:bg-amber-500/90",
  HALF_DAY: "bg-sky-600 text-white hover:bg-sky-600/90",
  ABSENT: "bg-red-600 text-white hover:bg-red-600/90",
};

/** Status toggle + hours for one worker on one date. */
export function AttendanceControls({
  date, workerId, workerName, status, hoursWorked, canWrite,
}: {
  date: string;
  workerId: string;
  workerName: string;
  status: AttendanceStatus | null;
  hoursWorked: number | null;
  canWrite: boolean;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [current, setCurrent] = useState<AttendanceStatus | null>(status);
  // A background refresh (LiveRefresh) or another device may change the saved status:
  // follow the server value whenever it changes.
  const [serverStatus, setServerStatus] = useState(status);
  if (status !== serverStatus) {
    setServerStatus(status);
    setCurrent(status);
  }

  function save(next: AttendanceToggle, hours?: number) {
    const previous = current;
    setCurrent(next); // optimistic
    start(async () => {
      const res = await upsertAttendance({ attendanceDate: date, workerId, status: next, hoursWorked: hours });
      if (!res.ok) {
        setCurrent(previous);
        toast.error(res.forbidden ? t.production.attendanceForbidden : res.error);
        return;
      }
      toast.success(`${workerName}: ${t.enums.attendanceStatus[next]}`);
      router.refresh();
    });
  }

  return (
    <>
      <TableCell>
        <div role="group" aria-label={t.production.attendanceForWorker(workerName)} className="flex flex-wrap gap-1">
          {ATTENDANCE_TOGGLE.map((s) => {
            const active = current === s;
            return (
              <Button
                key={s}
                type="button"
                size="sm"
                variant={active ? "default" : "outline"}
                aria-pressed={active}
                disabled={!canWrite || pending}
                className={cn(active && ACTIVE_CLASS[s])}
                onClick={() => {
                  if (!active) save(s);
                }}
              >
                {t.enums.attendanceStatus[s]}
              </Button>
            );
          })}
          {current === "LEAVE" && <span className="self-center text-sm text-muted-foreground">{t.production.onLeave}</span>}
        </div>
      </TableCell>
      <TableCell className="text-right">
        {canWrite && current && current !== "ABSENT" && current !== "LEAVE" ? (
          <Input
            key={`${current}-${hoursWorked}`}
            type="number"
            min={0}
            max={24}
            step="any"
            inputMode="decimal"
            aria-label={t.production.hoursBy(workerName)}
            className="ml-auto w-20 text-right tabular-nums"
            defaultValue={hoursWorked ?? ""}
            disabled={pending}
            onBlur={(e) => {
              const value = e.currentTarget.value;
              if (value === "" || Number(value) === hoursWorked) return;
              save(current as AttendanceToggle, Number(value));
            }}
          />
        ) : (
          <span className="tabular-nums">{current ? (hoursWorked ?? 0) : "—"}</span>
        )}
      </TableCell>
    </>
  );
}
