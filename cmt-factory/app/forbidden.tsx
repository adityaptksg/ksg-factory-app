import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

/** Rendered with HTTP 403 whenever forbidden() is called (OWNER-only modules). */
export default function Forbidden() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="max-w-md text-center">
        <p className="font-mono text-sm text-muted-foreground">403 Forbidden</p>
        <h1 className="mt-2 text-2xl font-semibold">You do not have access to this page</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Finance and Settings are available to the factory owner only.
        </p>
        <Link href="/dashboard" className={buttonVariants({ className: "mt-6" })}>
          Back to dashboard
        </Link>
      </div>
    </main>
  );
}
