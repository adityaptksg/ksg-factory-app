"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { LOCALES, type Locale } from "@/lib/i18n/config";
import { sendJson } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { useI18n } from "@/components/i18n-provider";

const NAMES: Record<Locale, string> = { en: "English", id: "Bahasa Indonesia" };

/**
 * EN | ID. Saves the choice, then re-renders the current page in that language: the address,
 * scroll position and anything typed into a form stay as they are. Never printed.
 */
export function LocaleSwitch({ tone = "light", className }: { tone?: "light" | "dark"; className?: string }) {
  const { locale, t } = useI18n();
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [refreshing, start] = useTransition();

  async function choose(next: Locale) {
    setSaving(true);
    const res = await sendJson("/api/locale", "POST", { locale: next }, t);
    setSaving(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.dismiss(); // messages still on screen are in the old language
    start(() => router.refresh());
  }

  return (
    <div
      role="group"
      aria-label={t.common.language}
      className={cn(
        "inline-flex shrink-0 rounded-lg p-0.5 text-xs font-semibold print:hidden",
        tone === "dark" ? "bg-white/12" : "bg-muted",
        className,
      )}
    >
      {LOCALES.map((l) => {
        const active = l === locale;
        return (
          <button
            key={l}
            type="button"
            lang={l}
            title={NAMES[l]}
            aria-label={`${l.toUpperCase()}, ${NAMES[l]}`}
            aria-pressed={active}
            disabled={saving || refreshing}
            onClick={() => choose(l)}
            className={cn(
              "min-h-8 min-w-9 rounded-md px-2 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
              tone === "dark"
                ? active ? "bg-white text-sidebar" : "text-sidebar-foreground hover:text-white"
                : active ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {l.toUpperCase()}
          </button>
        );
      })}
    </div>
  );
}
