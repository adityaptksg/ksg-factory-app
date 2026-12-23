"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useI18n } from "@/components/i18n-provider";

const ALL = "all";

function useSetParam() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (key: string, value: string | null) => {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    const qs = next.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };
}

/** Business-day picker; writes ?date=YYYY-MM-DD to the URL. */
export function DateFilter({ date }: { date: string }) {
  const { t } = useI18n();
  const setParam = useSetParam();
  return (
    <div className="grid gap-1.5">
      <Label htmlFor="production-date">{t.common.date}</Label>
      <Input
        id="production-date"
        type="date"
        className="w-44"
        value={date}
        onChange={(e) => {
          if (e.target.value) setParam("date", e.target.value);
        }}
      />
    </div>
  );
}

export type ProductionOrderOption = { id: string; poNumber: string; styleCode: string | null };

/** Order filter; writes ?orderId= to the URL ("All orders" removes it). */
export function OrderFilter({ options, selectedId }: { options: ProductionOrderOption[]; selectedId: string | null }) {
  const { t } = useI18n();
  const setParam = useSetParam();
  const items = [
    { value: ALL, label: t.production.allOrders },
    ...options.map((o) => ({ value: o.id, label: [o.poNumber, o.styleCode].filter(Boolean).join(" · ") })),
  ];
  return (
    <div className="grid gap-1.5">
      <Label htmlFor="production-order">{t.common.order}</Label>
      <Select
        value={selectedId ?? ALL}
        items={items}
        onValueChange={(v) => setParam("orderId", !v || v === ALL ? null : (v as string))}
      >
        <SelectTrigger id="production-order" className="w-64">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
