"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, LogIn, LogOut, MapPin } from "lucide-react";
import { toast } from "sonner";
import type { ClockState } from "@/lib/data/portal";
import { sendJson } from "@/lib/api-client";
import { getPosition } from "@/lib/geolocation";
import { FULL_DAY_MIN_HOURS } from "@/lib/attendance-rules";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useI18n, useMessage } from "@/components/i18n-provider";

/** Today's status and the one big button that applies to it. The server decides whether a punch counts. */
export function ClockCard({ clock, radiusMeters, ready }: { clock: ClockState; radiusMeters: number; ready: boolean }) {
  const { t, f } = useI18n();
  const router = useRouter();
  const [busy, setBusy] = useState<"locating" | "saving" | null>(null);
  const [error, setError] = useMessage<string>();
  /** Hours worked so far, while asking to confirm an early clock-out. */
  const [earlyHours, setEarlyHours] = useState<number | null>(null);

  async function punch(action: "in" | "out") {
    setError(null);
    setEarlyHours(null);
    try {
      setBusy("locating");
      const position = await getPosition(t);
      setBusy("saving");
      const res = await sendJson<{ message: string; distance: number }>("/api/my-portal/clock", "POST", { action, ...position }, t);
      if (!res.ok) setError(res.error);
      else toast.success(`${res.message} ${t.portal.gpsVerified(f.distance(res.distance))}`);
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  function clockOut() {
    if (clock.state !== "IN") return;
    const hours = (Date.now() - clock.clockInAt) / 3_600_000;
    if (hours < FULL_DAY_MIN_HOURS) setEarlyHours(hours);
    else void punch("out");
  }

  const waiting = busy && (
    <><Loader2 className="size-6! animate-spin" aria-hidden />{busy === "locating" ? t.location.finding : t.portal.saving}</>
  );
  const big = "h-20 w-full rounded-xl text-xl font-semibold";

  return (
    <Card>
      <CardContent className="grid gap-4">
        <div role="status" className="grid gap-0.5 text-center">
          <p className="text-sm text-muted-foreground">{t.portal.todayStatus}</p>
          <p className={cn("text-2xl font-semibold tabular-nums", clock.state === "IN" && "text-emerald-700")}>
            {clock.state === "NONE" && t.portal.notClockedIn}
            {clock.state === "IN" && t.portal.clockedInAt(clock.since)}
            {clock.state === "OUT" && t.portal.clockedOut(f.hours(clock.hours))}
          </p>
          {clock.state === "IN" && clock.startedYesterday && (
            <p className="text-sm text-muted-foreground">{t.portal.startedYesterday}</p>
          )}
          {clock.state === "OUT" && (
            <p className="text-sm text-muted-foreground tabular-nums">{t.portal.inOut(clock.since, clock.until)}</p>
          )}
        </div>

        {clock.state === "NONE" && (
          <Button className={cn(big, "bg-emerald-700 text-white hover:bg-emerald-800")} disabled={!ready || busy !== null} onClick={() => punch("in")}>
            {waiting || <><LogIn className="size-6!" aria-hidden />{t.portal.clockIn}</>}
          </Button>
        )}
        {clock.state === "IN" && (
          <Button className={big} disabled={!ready || busy !== null} onClick={clockOut}>
            {waiting || <><LogOut className="size-6!" aria-hidden />{t.portal.clockOut}</>}
          </Button>
        )}

        {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-800">{error}</p>}
        {clock.state !== "OUT" && (
          <p className="flex items-start justify-center gap-1.5 text-center text-sm text-muted-foreground">
            <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />
            {ready
              ? t.portal.worksWithin(f.distance(radiusMeters))
              : t.portal.noFactoryLocation}
          </p>
        )}
      </CardContent>

      <AlertDialog open={earlyHours !== null} onOpenChange={(open) => !open && setEarlyHours(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.portal.confirmOutTitle}</AlertDialogTitle>
            <AlertDialogDescription>
              {t.portal.confirmOut(f.hours(earlyHours ?? 0), FULL_DAY_MIN_HOURS)}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.portal.keepWorking}</AlertDialogCancel>
            <AlertDialogAction onClick={() => punch("out")}>{t.portal.confirmOutAction}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
