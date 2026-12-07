import { cn } from "@/lib/utils";

export const FACTORY_NAME = "PT KSG";

/** "7 Dec 2026, 14:05" in factory time (Asia/Jakarta). */
export function formatPrintDate(value: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(value);
}

/**
 * Letterhead for printed documents: factory name, document title, print date.
 * By default it shows only on paper (`hidden print:block`); pass `onScreen` for
 * document previews that should look the same on screen.
 */
export function PrintHeader({
  title,
  subtitle,
  reference,
  printedAt,
  onScreen = false,
}: {
  title: string;
  subtitle?: string;
  reference?: string;
  printedAt: string;
  onScreen?: boolean;
}) {
  return (
    <header
      className={cn(
        "mb-6 border-b-2 border-foreground pb-3 print:mb-5",
        onScreen ? "block" : "hidden print:block",
      )}
    >
      <div className="flex items-end justify-between gap-6">
        <div>
          <div className="text-lg font-bold leading-none tracking-tight">{FACTORY_NAME}</div>
          <div className="mt-1 text-xs text-muted-foreground">Cut, make and trim garment manufacturing</div>
        </div>
        <div className="text-right">
          <div className="text-lg font-semibold leading-none">{title}</div>
          {subtitle && <div className="mt-1 text-xs font-medium">{subtitle}</div>}
        </div>
      </div>
      <div className="mt-3 flex justify-between gap-6 text-xs text-muted-foreground">
        <span>{reference}</span>
        <span>Printed {printedAt}</span>
      </div>
    </header>
  );
}

/** Blank lines for wet signatures. */
export function SignatureLines({ labels, className }: { labels: string[]; className?: string }) {
  return (
    <div
      className={cn("mt-10 grid gap-8 break-inside-avoid", className)}
      style={{ gridTemplateColumns: `repeat(${labels.length}, minmax(0, 1fr))` }}
    >
      {labels.map((label) => (
        <div key={label} className="text-xs">
          <div className="h-14 border-b border-foreground" />
          <div className="mt-1.5 font-medium">{label}</div>
          <div className="mt-3 text-muted-foreground">Name / date</div>
        </div>
      ))}
    </div>
  );
}

/** On screen: a sheet of A4 paper on the canvas. On paper: just the content. */
export function PrintSheet({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <article
      className={cn(
        "mx-auto w-full max-w-[210mm] rounded-sm bg-white p-6 text-[0.8125rem] text-foreground shadow-[0_1px_2px_rgb(15_26_43/0.08),0_8px_24px_rgb(15_26_43/0.08)] ring-1 ring-border sm:p-[14mm]",
        "print:max-w-none print:rounded-none print:p-0 print:ring-0",
        className,
      )}
    >
      {children}
    </article>
  );
}

/** Label / value pairs for document fields. */
export function FieldGrid({ fields, className }: { fields: { label: string; value: React.ReactNode }[]; className?: string }) {
  return (
    <dl className={cn("grid grid-cols-2 gap-x-8 gap-y-3 sm:grid-cols-3", className)}>
      {fields.map((f) => (
        <div key={f.label} className="border-b border-border pb-1.5">
          <dt className="text-xs text-muted-foreground">{f.label}</dt>
          <dd className="mt-0.5 font-medium">{f.value}</dd>
        </div>
      ))}
    </dl>
  );
}
