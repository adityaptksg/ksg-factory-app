import { requireUser } from "@/lib/guards";
import { allowedPermissions, type Role } from "@/lib/permissions";
import { AppSidebar } from "@/components/app-sidebar";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await requireUser();
  const role = session.user.role as Role;
  const allowed = await allowedPermissions(role);

  return (
    <div className="flex min-h-screen">
      <AppSidebar
        allowed={allowed}
        user={{ name: session.user.name, email: session.user.email, role: role ?? "" }}
      />
      <main className="flex-1 p-6">{children}</main>
    </div>
  );
}
