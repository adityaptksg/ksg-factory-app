import { Suspense } from "react";
import { requireUser } from "@/lib/guards";
import { ProductionTabs } from "@/components/production/production-tabs";
import { LiveRefresh } from "@/components/live-refresh";

export default async function ProductionLayout({ children }: { children: React.ReactNode }) {
  await requireUser();
  return (
    <>
      <Suspense fallback={<div className="h-[41px] border-b" />}>
        <ProductionTabs />
      </Suspense>
      {/* Output and attendance logged on any device show up here without a reload. */}
      <div className="mt-3 flex justify-end">
        <LiveRefresh />
      </div>
      <div className="mt-3">{children}</div>
    </>
  );
}
