"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { updateOrderStatus } from "@/actions/orders";
import { type OrderStatus } from "@/lib/orders-labels";
import { toItems } from "@/lib/resources-labels";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useI18n } from "@/components/i18n-provider";

/** Inline status editor. Allowed for SUPERVISOR and OWNER/ADMIN (orders.update_status). */
export function OrderStatusSelect({
  orderId, poNumber, status,
}: {
  orderId: string;
  poNumber: string;
  status: OrderStatus;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const items = toItems(t.enums.orderStatus);
  const [value, setValue] = useState<OrderStatus>(status);
  // A background refresh (LiveRefresh) or another device may change the saved status:
  // follow the server value whenever it changes.
  const [serverStatus, setServerStatus] = useState(status);
  if (status !== serverStatus) {
    setServerStatus(status);
    setValue(status);
  }
  const [pending, start] = useTransition();

  function change(next: OrderStatus | null) {
    if (!next || next === value) return;
    const previous = value;
    setValue(next); // optimistic
    start(async () => {
      const res = await updateOrderStatus(orderId, next);
      if (!res.ok) {
        setValue(previous);
        toast.error(res.forbidden ? t.orders.statusForbidden : res.error);
        return;
      }
      toast.success(t.orders.nowStatus(poNumber, t.enums.orderStatus[next]));
      router.refresh();
    });
  }

  return (
    <Select value={value} onValueChange={(v) => change(v as OrderStatus | null)} items={items} disabled={pending}>
      <SelectTrigger size="sm" className="w-32" aria-label={t.orders.statusFor(poNumber)}>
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
  );
}
