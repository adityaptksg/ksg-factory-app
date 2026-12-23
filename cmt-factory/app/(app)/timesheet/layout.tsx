import { requireTimesheet } from "@/lib/guards";
import { countPendingLeave } from "@/lib/data/timesheet";
import { TimesheetTabs } from "@/components/timesheet/timesheet-tabs";

export default async function TimesheetLayout({ children }: { children: React.ReactNode }) {
  await requireTimesheet();
  return (
    <>
      <TimesheetTabs pendingLeave={countPendingLeave()} />
      <div className="mt-6 print:mt-0">{children}</div>
    </>
  );
}
