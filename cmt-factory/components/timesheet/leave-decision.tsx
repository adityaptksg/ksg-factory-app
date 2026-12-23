"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import { sendJson } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/components/i18n-provider";

/** Optional note plus one-click Approve / Reject for a pending request. */
export function LeaveDecision({ id, workerName }: { id: string; workerName: string }) {
  const { t, f } = useI18n();
  const router = useRouter();
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);

  async function decide(decision: "APPROVED" | "REJECTED") {
    setPending(true);
    const res = await sendJson<{ keptDates: string[] }>(`/api/timesheet/leave/${id}`, "PATCH", { decision, note }, t);
    setPending(false);
    if (!res.ok) toast.error(res.error);
    else if (res.keptDates.length > 0) {
      toast.success(t.timesheet.approvedFor(workerName), {
        description: t.timesheet.kept(res.keptDates.map(f.businessDate).join("; ")),
        duration: 10_000,
      });
    } else toast.success(decision === "APPROVED" ? t.timesheet.approvedFor(workerName) : t.timesheet.rejectedFor(workerName));
    router.refresh();
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={500}
        placeholder={t.timesheet.noteOptional}
        aria-label={t.timesheet.noteFor(workerName)}
        className="w-44"
      />
      <Button disabled={pending} onClick={() => decide("APPROVED")}><Check aria-hidden />{t.timesheet.approve}</Button>
      <Button variant="destructive" disabled={pending} onClick={() => decide("REJECTED")}><X aria-hidden />{t.timesheet.reject}</Button>
    </div>
  );
}
