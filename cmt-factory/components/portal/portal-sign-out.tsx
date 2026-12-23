"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { useI18n } from "@/components/i18n-provider";

export function PortalSignOut() {
  const { t } = useI18n();
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={async () => {
        await authClient.signOut();
        router.push("/login");
        router.refresh();
      }}
      className="flex min-h-11 items-center gap-2 rounded-md px-2 text-sm font-medium whitespace-nowrap outline-none hover:bg-white/8 hover:text-white focus-visible:ring-2 focus-visible:ring-sidebar-ring"
    >
      <LogOut className="size-4" aria-hidden />
      {t.shell.signOut}
    </button>
  );
}
