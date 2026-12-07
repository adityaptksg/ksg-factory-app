import { Inbox, type LucideIcon } from "lucide-react";
import { TableCell, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

/** An empty list says what is missing and what to do next. */
export function EmptyState({
  title,
  hint,
  icon: Icon = Inbox,
  children,
  className,
}: {
  title: string;
  hint?: React.ReactNode;
  icon?: LucideIcon;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center gap-2 px-4 py-10 text-center", className)}>
      <span className="grid size-10 place-items-center rounded-full bg-secondary text-secondary-foreground" aria-hidden>
        <Icon className="size-5" />
      </span>
      <p className="text-sm font-medium">{title}</p>
      {hint && <p className="max-w-sm text-sm whitespace-normal text-muted-foreground">{hint}</p>}
      {children}
    </div>
  );
}

/** EmptyState spanning a whole table body. */
export function TableEmpty({ colSpan, ...props }: { colSpan: number } & React.ComponentProps<typeof EmptyState>) {
  return (
    <TableRow className="hover:bg-transparent">
      <TableCell colSpan={colSpan} className="p-0">
        <EmptyState {...props} />
      </TableCell>
    </TableRow>
  );
}
