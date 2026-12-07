import { requireUser } from "@/lib/guards";
import { allowedPermissions, type Role } from "@/lib/permissions";
import { AppSidebar } from "@/components/app-sidebar";
import { AppHeader } from "@/components/app-header";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await requireUser();
  const role = session.user.role as Role;
  const allowed = await allowedPermissions(role);
  const user = { name: session.user.name, email: session.user.email, role: role ?? "" };

  return (
    <div className="flex min-h-screen print:block print:min-h-0">
      <AppSidebar allowed={allowed} user={user} />
      <div className="flex min-w-0 flex-1 flex-col">
        <AppHeader allowed={allowed} user={user} />
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 lg:px-8 print:max-w-none print:p-0">
          {children}
        </main>
      </div>
    </div>
  );
}
