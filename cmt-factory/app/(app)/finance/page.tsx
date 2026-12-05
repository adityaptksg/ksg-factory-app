import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/guards";

export default async function FinancePage() {
  await requireOwner();
  redirect("/finance/expenses");
}
