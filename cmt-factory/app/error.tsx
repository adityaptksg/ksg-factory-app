"use client";

import { useEffect } from "react";
import { useI18n } from "@/components/i18n-provider";
import { Button } from "@/components/ui/button";

/** Shown when a page fails unexpectedly. The details stay in the server log. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { t } = useI18n();
  useEffect(() => console.error(error), [error]);
  return (
    <main className="flex min-h-[70vh] items-center justify-center p-6">
      <div className="max-w-md text-center">
        <h1 className="text-2xl font-semibold">{t.errors.crashTitle}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{t.errors.unexpected}</p>
        <Button className="mt-6" onClick={reset}>{t.errors.tryAgain}</Button>
      </div>
    </main>
  );
}
