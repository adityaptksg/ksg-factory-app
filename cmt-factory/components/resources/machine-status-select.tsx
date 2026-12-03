"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { updateMachineStatus } from "@/actions/machines";
import { MACHINE_STATUS_LABELS, toItems, type MachineStatus } from "@/lib/resources-labels";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

const ITEMS = toItems(MACHINE_STATUS_LABELS);

/** Inline status editor. Allowed for SUPERVISOR and OWNER/ADMIN (resources.update_machine_status). */
export function MachineStatusSelect({
  machineId, code, status,
}: {
  machineId: string;
  code: string;
  status: MachineStatus;
}) {
  const router = useRouter();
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
        toast.error(res.error === "Forbidden" ? "You are not allowed to change machine status." : res.error);
        return;
      }
      toast.success(`${code} is now ${MACHINE_STATUS_LABELS[next]}`);
      router.refresh();
    });
  }

  return (
    <Select value={value} onValueChange={(v) => change(v as MachineStatus | null)} items={ITEMS} disabled={pending}>
      <SelectTrigger size="sm" className="w-36" aria-label={`Status for ${code}`}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {ITEMS.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
