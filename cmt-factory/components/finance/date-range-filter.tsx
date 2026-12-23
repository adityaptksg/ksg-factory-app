"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useI18n } from "@/components/i18n-provider";

/** Start/end business-day pickers; writes ?start=&end= to the URL. */
export function DateRangeFilter({ start, end }: { start: string; end: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  function set(key: "start" | "end", value: string) {
    if (!value) return;
    const next = new URLSearchParams(params.toString());
    next.set("start", key === "start" ? value : start);
    next.set("end", key === "end" ? value : end);
    router.push(`${pathname}?${next}`);
  }

  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="grid gap-1.5">
        <Label htmlFor="range-start">{t.common.startDate}</Label>
        <Input id="range-start" type="date" className="w-44" value={start} max={end} onChange={(e) => set("start", e.target.value)} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="range-end">{t.common.endDate}</Label>
        <Input id="range-end" type="date" className="w-44" value={end} min={start} onChange={(e) => set("end", e.target.value)} />
      </div>
    </div>
  );
}
