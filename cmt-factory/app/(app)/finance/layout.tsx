import { requireRole } from "@/lib/guards";

export default async function GuardedLayout({ children }: { children: React.ReactNode }) {
  await requireRole(["OWNER", "ADMIN"]);
  return <>{children}</>;
}
