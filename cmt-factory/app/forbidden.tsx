import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { LocaleSwitch } from "@/components/locale-switch";
import { ForbiddenRedirect } from "@/components/forbidden-redirect";
import { getSession, homePath } from "@/lib/guards";
import { getI18n } from "@/lib/i18n/server";

/**
 * Rendered with HTTP 403 whenever forbidden() is called. An HTTP answer cannot be both a 403
 * and a redirect, so the status stays 403 and the page itself moves the browser on:
 * employees always go to /my-portal, everyone else leaves /timesheet for the dashboard.
 */
export default async function Forbidden() {
  const { t } = await getI18n();
  const session = await getSession();
  const employee = session?.user.role === "EMPLOYEE";
  const home = homePath(session?.user.role);
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <LocaleSwitch className="fixed top-4 right-4" />
      <ForbiddenRedirect employee={employee} />
      <div className="max-w-md text-center">
        <p className="font-mono text-sm text-muted-foreground">{t.errors.forbiddenCode}</p>
        <h1 className="mt-2 text-2xl font-semibold">{t.errors.forbiddenTitle}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {employee
            ? t.errors.toPortal
            : t.errors.ownerOnly}
        </p>
        <Link href={home} className={buttonVariants({ className: "mt-6" })}>
          {employee ? t.errors.goToPortal : t.errors.backToDashboard}
        </Link>
      </div>
    </main>
  );
}
