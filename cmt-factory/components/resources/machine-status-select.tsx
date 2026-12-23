"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { updateMachineStatus } from "@/actions/machines";
import { toItems, type MachineStatus } from "@/lib/resources-labels";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useI18n } from "@/components/i18n-provider";

/** Inline status editor. Allowed for SUPERVISOR and OWNER/ADMIN (resources.update_machine_status). */
export function MachineStatusSelect({
  machineId, code, status,
}: {
  machineId: string;
  code: string;
  status: MachineStatus;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const items = toItems(t.enums.machineStatus);
  const [value, setValue] = useState<MachineStatus>(status);
  const [pending, start] = useTransition();

  function change(next: MachineStatus | null) {
    if (!next || next === value) return;
    const previous = value;
    setValue(next); // optimistic
    start(async () => {
      const res = await updateMachineStatus(machineId, next);
      if (!res.ok) {
        setValue(previous);
        toast.error(res.forbidden ? t.resources.statusForbidden : res.error);
        return;
      }
      toast.success(t.resources.nowStatus(code, t.enums.machineStatus[next]));
      router.refresh();
    });
  }

  return (
    <Select value={value} onValueChange={(v) => change(v as MachineStatus | null)} items={items} disabled={pending}>
      <SelectTrigger size="sm" className="w-36" aria-label={t.resources.statusFor(code)}>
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
