import { requireOwner } from "@/lib/guards";

export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  await requireOwner();
  return <>{children}</>;
}
