"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { MoreHorizontal, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { createUser, resetUserPassword, toggleUserActive, updateUserRole } from "@/actions/settings";
import { ROLE_LABELS, type UserRole } from "@/lib/finance-labels";
import { MIN_PASSWORD_LENGTH } from "@/lib/password-policy";
import { toItems } from "@/lib/resources-labels";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FormLevelError, FormSelect, SubmitButton, type FormError } from "@/components/resources/form-bits";
import { ConfirmDialog } from "@/components/resources/confirm-dialog";

const ROLE_ITEMS = toItems(ROLE_LABELS);

export type SettingsUser = { id: string; name: string; email: string; role: UserRole; banned: boolean };

/** Shared dialog shell: posts the form, shows field / form errors, toasts on success. */
function ActionDialog({
  open, onOpenChange, title, description, fields, submitLabel, successMessage, onSubmit, children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  fields: string[];
  submitLabel: string;
  successMessage: string;
  onSubmit: (data: Record<string, FormDataEntryValue>) => Promise<{ ok: true } | { ok: false; error: string; field?: string }>;
  children: (error: FormError) => React.ReactNode;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<FormError>(null);

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    setError(null);
    start(async () => {
      const res = await onSubmit(data);
      if (!res.ok) {
        setError({ message: res.error, field: res.field });
        toast.error(res.error);
        return;
      }
      toast.success(successMessage);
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
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4" noValidate>
          {children(error)}
          <FormLevelError error={error} fields={fields} />
          <DialogFooter>
            <SubmitButton pending={pending}>{submitLabel}</SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AddUserButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <UserPlus />
        Add User
      </Button>
      <ActionDialog
        open={open}
        onOpenChange={setOpen}
        title="Add user"
        fields={["name", "email", "password", "role"]}
        submitLabel="Add user"
        successMessage="User added"
        onSubmit={(data) => createUser(data)}
      >
        {(error) => (
          <>
            <Field id="name" label="Name" error={error}>
              <Input id="name" name="name" placeholder="Full name" autoComplete="off" />
            </Field>
            <Field id="email" label="Email" error={error}>
              <Input id="email" name="email" type="email" placeholder="name@cmt.local" autoComplete="off" />
            </Field>
            <Field id="password" label="Password" error={error}>
              <Input id="password" name="password" type="password" placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`} autoComplete="new-password" />
            </Field>
            <Field id="role" label="Role" error={error}>
              <FormSelect id="role" name="role" defaultValue="SUPERVISOR" items={ROLE_ITEMS} />
            </Field>
          </>
        )}
      </ActionDialog>
    </>
  );
}

/**
 * Change Role and Deactivate are disabled for the signed-in owner's own row
 * (the server actions refuse it too).
 */
export function UserRowActions({ user, isSelf }: { user: SettingsUser; isSelf: boolean }) {
  const [roleOpen, setRoleOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [activeOpen, setActiveOpen] = useState(false);
  const active = !user.banned;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`Actions for ${user.name}`} />}>
          <MoreHorizontal />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem disabled={isSelf} onClick={() => setRoleOpen(true)}>Change Role</DropdownMenuItem>
          <DropdownMenuItem onClick={() => setPasswordOpen(true)}>Reset Password</DropdownMenuItem>
          <DropdownMenuItem
            variant={active ? "destructive" : "default"}
            disabled={isSelf}
            onClick={() => setActiveOpen(true)}
          >
            {active ? "Deactivate" : "Reactivate"}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {isSelf && <span className="sr-only">You cannot change the role of, or deactivate, your own account.</span>}

      <ActionDialog
        open={roleOpen}
        onOpenChange={setRoleOpen}
        title={`Change role for ${user.name}`}
        description="Owner has full access. Admin and Supervisor cannot open Finance or Settings."
        fields={["role"]}
        submitLabel="Save role"
        successMessage="Role updated"
        onSubmit={(data) => updateUserRole(user.id, data.role)}
      >
        {(error) => (
          <Field id="role" label="Role" error={error}>
            <FormSelect id="role" name="role" defaultValue={user.role} items={ROLE_ITEMS} />
          </Field>
        )}
      </ActionDialog>

      <ActionDialog
        open={passwordOpen}
        onOpenChange={setPasswordOpen}
        title={`Reset password for ${user.name}`}
        description="Share the new password with the user directly."
        fields={["newPassword"]}
        submitLabel="Reset password"
        successMessage="Password reset"
        onSubmit={(data) => resetUserPassword(user.id, data.newPassword)}
      >
        {(error) => (
          <Field id="newPassword" label="New password" error={error}>
            <Input id="newPassword" name="newPassword" type="password" placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`} autoComplete="new-password" />
          </Field>
        )}
      </ActionDialog>

      <ConfirmDialog
        open={activeOpen}
        onOpenChange={setActiveOpen}
        title={active ? `Deactivate ${user.name}?` : `Reactivate ${user.name}?`}
        description={
          active
            ? "They will be signed out everywhere and cannot sign in until reactivated."
            : "They will be able to sign in again with their current password."
        }
        confirmLabel={active ? "Deactivate" : "Reactivate"}
        successMessage={active ? "User deactivated" : "User reactivated"}
        onConfirm={() => toggleUserActive(user.id, !active)}
      />
    </>
  );
}
