import { Suspense } from "react";
import { requireUser } from "@/lib/guards";
import { ProductionTabs } from "@/components/production/production-tabs";

export default async function ProductionLayout({ children }: { children: React.ReactNode }) {
  await requireUser();
  return (
    <>
      <h1 className="text-2xl font-semibold">Production</h1>
      <Suspense fallback={<div className="mt-4 h-[41px] border-b" />}>
        <ProductionTabs />
      </Suspense>
      <div className="mt-6">{children}</div>
    </>
  );
}
