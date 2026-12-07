import { requireUser } from "@/lib/guards";
import { ResourceTabs } from "@/components/resources/resource-tabs";

export default async function ResourcesLayout({ children }: { children: React.ReactNode }) {
  await requireUser();
  return (
    <>
      <ResourceTabs />
      <div className="mt-6">{children}</div>
    </>
  );
}
