import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

/** Rendered with HTTP 401 whenever unauthorized() is called (signed-out request to an Owner-only action). */
export default function Unauthorized() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="max-w-md text-center">
        <p className="font-mono text-sm text-muted-foreground">401 Unauthorized</p>
        <h1 className="mt-2 text-2xl font-semibold">Please sign in</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Your session has ended or you are not signed in.
        </p>
        <Link href="/login" className={buttonVariants({ className: "mt-6" })}>
          Go to sign in
        </Link>
      </div>
    </main>
  );
}
