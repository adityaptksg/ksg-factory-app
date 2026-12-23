import { redirect } from "next/navigation";
import { LocaleSwitch } from "@/components/locale-switch";
import { getSession, homePath } from "@/lib/guards";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (session) redirect(homePath(session.user.role));
  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40 p-4">
      <div className="w-full max-w-sm">
        <div className="mb-3 flex justify-end"><LocaleSwitch className="ring-1 ring-border" /></div>
        {children}
      </div>
    </div>
  );
}
