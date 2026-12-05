import { Suspense } from "react";
import { requireOwner } from "@/lib/guards";
import { FinanceTabs } from "@/components/finance/finance-tabs";

export default async function FinanceLayout({ children }: { children: React.ReactNode }) {
  await requireOwner();
  return (
    <>
      <h1 className="text-2xl font-semibold">Finance</h1>
      <Suspense fallback={<div className="mt-4 h-[41px] border-b" />}>
        <FinanceTabs />
      </Suspense>
      <div className="mt-6">{children}</div>
    </>
  );
}
