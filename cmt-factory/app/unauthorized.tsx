import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { LocaleSwitch } from "@/components/locale-switch";
import { getI18n } from "@/lib/i18n/server";

/** Rendered with HTTP 401 whenever unauthorized() is called (signed-out request to an Owner-only action). */
export default async function Unauthorized() {
  const { t } = await getI18n();
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <LocaleSwitch className="fixed top-4 right-4" />
      <div className="max-w-md text-center">
        <p className="font-mono text-sm text-muted-foreground">{t.errors.unauthorizedCode}</p>
        <h1 className="mt-2 text-2xl font-semibold">{t.errors.unauthorizedTitle}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t.errors.unauthorizedHint}
        </p>
        <Link href="/login" className={buttonVariants({ className: "mt-6" })}>
          {t.errors.goToSignIn}
        </Link>
      </div>
    </main>
  );
}
