"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useI18n } from "@/components/i18n-provider";

/** Opens the browser print dialog; "Save as PDF" is a destination there. Never printed itself. */
export function PrintButton({
  label,
  variant = "outline",
  className,
}: {
  label?: string;
  variant?: "outline" | "default";
  className?: string;
}) {
  const { t } = useI18n();
  return (
    <Button
      type="button"
      variant={variant}
      size="lg"
      className={cn("print:hidden", className)}
      onClick={() => window.print()}
    >
      <Printer aria-hidden />
      {label ?? t.print.printPdf}
    </Button>
  );
}
