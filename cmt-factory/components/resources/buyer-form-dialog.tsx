"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { createBuyer, updateBuyer } from "@/actions/buyers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Field, FormLevelError, SubmitButton, type FormError } from "./form-bits";

/** Only rendered for users with resources.write, so defaultCmtRate is present. */
export type BuyerFormValues = {
  id: string;
  name: string;
  contactName: string | null;
  phone: string | null;
  email: string | null;
  defaultCmtRate: number | null;
};

const FIELDS = ["name", "contactName", "phone", "email", "defaultCmtRate"];

export function BuyerFormDialog({
  buyer, open, onOpenChange,
}: {
  buyer?: BuyerFormValues;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<FormError>(null);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    setError(null);
    start(async () => {
      const res = buyer ? await updateBuyer(buyer.id, data) : await createBuyer(data);
      if (!res.ok) {
        setError({ message: res.error, field: res.field });
        return;
      }
      toast.success(buyer ? "Buyer updated" : "Buyer added");
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setError(null);
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{buyer ? "Edit buyer" : "Add buyer"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4" noValidate>
          <Field id="name" label="Name" error={error}>
            <Input id="name" name="name" defaultValue={buyer?.name} placeholder="Company name" />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field id="contactName" label="Contact" error={error}>
              <Input id="contactName" name="contactName" defaultValue={buyer?.contactName ?? ""} placeholder="Contact person" />
            </Field>
            <Field id="phone" label="Phone" error={error}>
              <Input id="phone" name="phone" type="tel" defaultValue={buyer?.phone ?? ""} placeholder="+1-415-555-0100" />
            </Field>
          </div>
          <Field id="email" label="Email" error={error}>
            <Input id="email" name="email" type="email" defaultValue={buyer?.email ?? ""} placeholder="buyer@example.com" />
          </Field>
          <Field id="defaultCmtRate" label="Default CMT rate (IDR per piece)" error={error}>
            <Input
              id="defaultCmtRate"
              name="defaultCmtRate"
              type="number"
              min={0}
              step={1}
              inputMode="numeric"
              defaultValue={buyer?.defaultCmtRate ?? ""}
              placeholder="25000"
            />
          </Field>
          <FormLevelError error={error} fields={FIELDS} />
          <DialogFooter>
            <SubmitButton pending={pending}>{buyer ? "Save changes" : "Add buyer"}</SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AddBuyerButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus />
        Add Buyer
      </Button>
      <BuyerFormDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
