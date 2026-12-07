import { Suspense } from "react";
import { requireUser } from "@/lib/guards";
import { ProductionTabs } from "@/components/production/production-tabs";

export default async function ProductionLayout({ children }: { children: React.ReactNode }) {
  await requireUser();
  return (
    <>
      <Suspense fallback={<div className="h-[41px] border-b" />}>
        <ProductionTabs />
      </Suspense>
      <div className="mt-6">{children}</div>
    </>
  );
}
