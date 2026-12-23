import type { Metadata } from "next";
import { requireEmployee } from "@/lib/guards";
import { LocaleSwitch } from "@/components/locale-switch";
import { PortalSignOut } from "@/components/portal/portal-sign-out";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: `${t.portal.title} | ${t.common.brand}` };
}

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const { t } = await getI18n();
  await requireEmployee();
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 bg-sidebar text-sidebar-foreground">
        <div className="mx-auto flex min-h-14 max-w-xl items-center gap-2 px-4 sm:gap-3">
          <span
            aria-hidden
            className="grid size-8 place-items-center rounded-md bg-thread font-mono text-[0.65rem] font-semibold tracking-tight text-sidebar"
          >
            KSG
          </span>
          <h1 className="min-w-0 flex-1 truncate text-base font-semibold text-white">{t.portal.title}</h1>
          <LocaleSwitch tone="dark" />
          <PortalSignOut />
        </div>
      </header>
      <main className="mx-auto grid max-w-xl grid-cols-1 gap-4 px-4 py-5 pb-12">{children}</main>
    </div>
  );
}
