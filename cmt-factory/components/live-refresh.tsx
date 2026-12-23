"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { useI18n } from "@/components/i18n-provider";

const DEFAULT_INTERVAL_MS = 10_000;
/** Ignore a second trigger this soon after the last refresh (focus + visibility fire together). */
const MIN_GAP_MS = 2_000;

/**
 * Keeps the current page live: re-fetches its server data in the background every
 * `intervalMs` while the tab is visible, and right away when the user comes back to the
 * app (tab switch, phone unlocked, window focused, back online). Only changed data is
 * re-rendered; scroll position, open filters and typed text stay as they are.
 *
 * Pauses while a dialog, dropdown or menu is open, so nothing shifts under the user's finger.
 * Renders a small "Live" indicator, hidden when printing.
 */
export function LiveRefresh({ intervalMs = DEFAULT_INTERVAL_MS, className }: { intervalMs?: number; className?: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const lastRefresh = useRef(0);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);

  useEffect(() => {
    lastRefresh.current = Date.now();

    const busy = () =>
      document.querySelector('[role="dialog"], [role="alertdialog"], [role="listbox"], [role="menu"]') !== null;

    const refresh = (force = false) => {
      if (document.visibilityState !== "visible" || !navigator.onLine) return;
      if (busy()) return;
      const now = Date.now();
      if (!force && now - lastRefresh.current < MIN_GAP_MS) return;
      lastRefresh.current = now;
      router.refresh();
      setUpdatedAt(new Date(now));
    };

    const timer = window.setInterval(() => refresh(true), intervalMs);
    const onReturn = () => refresh();
    const onVisibility = () => {
      if (document.visibilityState === "visible") refresh();
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", onReturn);
    window.addEventListener("online", onReturn);
    window.addEventListener("pageshow", onReturn);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", onReturn);
      window.removeEventListener("online", onReturn);
      window.removeEventListener("pageshow", onReturn);
    };
  }, [router, intervalMs]);

  return (
    <span
      className={cn("inline-flex items-center gap-1.5 text-xs text-muted-foreground print:hidden", className)}
      title={t.shell.updatesEvery(Math.round(intervalMs / 1000))}
    >
      <span className="relative flex size-2" aria-hidden>
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500 opacity-60 motion-reduce:animate-none" />
        <span className="relative inline-flex size-2 rounded-full bg-emerald-600" />
      </span>
      {t.shell.live}
      {updatedAt && (
        <span className="tabular-nums">
          {t.shell.updatedAt(updatedAt.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" }))}
        </span>
      )}
    </span>
  );
}
