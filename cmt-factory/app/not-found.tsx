import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { getI18n } from "@/lib/i18n/server";

export default async function NotFound() {
  const { t } = await getI18n();
  return (
    <main className="flex min-h-[70vh] items-center justify-center p-6">
      <div className="max-w-md text-center">
        <p className="font-mono text-sm text-muted-foreground">{t.errors.missingCode}</p>
        <h1 className="mt-2 text-2xl font-semibold">{t.errors.missingTitle}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{t.errors.missingHint}</p>
        <Link href="/" className={buttonVariants({ className: "mt-6" })}>{t.errors.goToStart}</Link>
      </div>
    </main>
  );
}
