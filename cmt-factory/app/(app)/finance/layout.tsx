import { Suspense } from "react";
import { requireOwner } from "@/lib/guards";
import { FinanceTabs } from "@/components/finance/finance-tabs";

export default async function FinanceLayout({ children }: { children: React.ReactNode }) {
  await requireOwner();
  return (
    <>
      <Suspense fallback={<div className="h-[41px] border-b" />}>
        <FinanceTabs />
      </Suspense>
      <div className="mt-6 print:mt-0">{children}</div>
    </>
  );
}
