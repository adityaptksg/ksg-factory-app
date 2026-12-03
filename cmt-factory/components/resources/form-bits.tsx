"use client";

import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

export type FormError = { message: string; field?: string } | null;

/** Label + control + inline error for one field. */
export function Field({
  id, label, error, children,
}: {
  id: string;
  label: string;
  error: FormError;
  children: React.ReactNode;
}) {
  const message = error?.field === id ? error.message : null;
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {message && <p className="text-sm text-red-600">{message}</p>}
    </div>
  );
}

/** Error with no matching field (e.g. "Forbidden"), shown above the buttons. */
export function FormLevelError({ error, fields }: { error: FormError; fields: string[] }) {
  if (!error || (error.field && fields.includes(error.field))) return null;
  return <p className="text-sm text-red-600">{error.message}</p>;
}

/** Base UI Select that submits its value with the form under `name`. */
export function FormSelect({
  id, name, defaultValue, items, placeholder,
}: {
  id: string;
  name: string;
  defaultValue?: string;
  items: { value: string; label: string }[];
  placeholder?: string;
}) {
  return (
    <Select name={name} defaultValue={defaultValue} items={items}>
      <SelectTrigger id={id} className="w-full">
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function SubmitButton({ pending, children }: { pending: boolean; children: React.ReactNode }) {
  return (
    <Button type="submit" disabled={pending}>
      {pending && <Loader2 className="animate-spin" />}
      {children}
    </Button>
  );
}
