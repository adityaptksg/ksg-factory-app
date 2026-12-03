import { requireUser } from "@/lib/guards";
import { ResourceTabs } from "@/components/resources/resource-tabs";

export default async function ResourcesLayout({ children }: { children: React.ReactNode }) {
  await requireUser();
  return (
    <>
      <h1 className="text-2xl font-semibold">Resources</h1>
      <ResourceTabs />
      <div className="mt-6">{children}</div>
    </>
  );
}
