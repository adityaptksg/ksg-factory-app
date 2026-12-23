"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useI18n } from "@/components/i18n-provider";

const ALL = "all";

/** Writes ?workerId= to the URL and keeps the date range. */
export function EmployeeFilter({
  workers, selectedId,
}: { workers: { id: string; name: string; employeeCode: string }[]; selectedId: string | null }) {
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const items = [
    { value: ALL, label: t.timesheet.allEmployees },
    ...workers.map((w) => ({ value: w.id, label: `${w.name} (${w.employeeCode})` })),
  ];
  return (
    <div className="grid gap-1.5">
      <Label htmlFor="employee-filter">{t.common.employee}</Label>
      <Select
        value={selectedId ?? ALL}
        items={items}
        onValueChange={(v) => {
          const next = new URLSearchParams(params.toString());
          if (!v || v === ALL) next.delete("workerId");
          else next.set("workerId", v as string);
          router.push(`${pathname}?${next}`);
        }}
      >
        <SelectTrigger id="employee-filter" className="w-56"><SelectValue /></SelectTrigger>
        <SelectContent>
          {items.map((i) => <SelectItem key={i.value} value={i.value}>{i.label}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}
