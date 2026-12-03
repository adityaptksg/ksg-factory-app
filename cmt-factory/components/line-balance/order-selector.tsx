"use client";

import { useRouter } from "next/navigation";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

export type OrderOption = { id: string; poNumber: string; styleCode: string | null; buyerName: string | null };

export function OrderSelector({ options, selectedId }: { options: OrderOption[]; selectedId: string | null }) {
  const router = useRouter();
  const items = options.map((o) => ({
    value: o.id,
    label: [o.poNumber, o.styleCode, o.buyerName].filter(Boolean).join(" · "),
  }));

  return (
    <Select
      value={selectedId}
      items={items}
      onValueChange={(v) => {
        if (v) router.push(`/line-balance?orderId=${encodeURIComponent(v as string)}`);
      }}
    >
      <SelectTrigger className="w-full max-w-md" aria-label="Select an order">
        <SelectValue placeholder="Select an order" />
      </SelectTrigger>
      <SelectContent>
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
