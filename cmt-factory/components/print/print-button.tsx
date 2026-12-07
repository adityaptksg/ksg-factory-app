"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Opens the browser print dialog; "Save as PDF" is a destination there. Never printed itself. */
export function PrintButton({
  label = "Print / PDF",
  variant = "outline",
  className,
}: {
  label?: string;
  variant?: "outline" | "default";
  className?: string;
}) {
  return (
    <Button
      type="button"
      variant={variant}
      size="lg"
      className={cn("print:hidden", className)}
      onClick={() => window.print()}
    >
      <Printer aria-hidden />
      {label}
    </Button>
  );
}
