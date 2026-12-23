"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { MoreHorizontal, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { createUser, resetUserPassword, toggleUserActive, updateUserRole } from "@/actions/settings";
import { type UserRole } from "@/lib/finance-labels";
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
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useI18n } from "@/components/i18n-provider";

export type WorkerOption = { id: string; name: string; employeeCode: string };
export type SettingsUser = {
  id: string; name: string; email: string; role: UserRole; banned: boolean; worker: WorkerOption | null;
};

/** Role picker; choosing Employee also asks which worker the login belongs to. */
function RoleFields({
  error, defaultRole, defaultWorkerId, workers,
}: {
  error: FormError;
  defaultRole: UserRole;
  defaultWorkerId?: string;
  workers: WorkerOption[];
}) {
  const { t } = useI18n();
  const [role, setRole] = useState<UserRole>(defaultRole);
  const roleItems = toItems(t.enums.role);
  return (
    <>
      <Field id="role" label={t.common.role} error={error}>
        <Select name="role" value={role} onValueChange={(v) => v && setRole(v as UserRole)} items={roleItems}>
          <SelectTrigger id="role" className="w-full"><SelectValue /></SelectTrigger>
          <SelectContent>
            {roleItems.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </Field>
      {role === "EMPLOYEE" && (
        <Field id="workerId" label={t.settings.linkedWorker} error={error}>
          {workers.length > 0 ? (
            <FormSelect
              id="workerId"
              name="workerId"
              defaultValue={defaultWorkerId}
              placeholder={t.settings.chooseWorker}
              items={workers.map((w) => ({ value: w.id, label: `${w.name} (${w.employeeCode})` }))}
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              {t.settings.allLinked}
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            {t.settings.employeeScope}
          </p>
        </Field>
      )}
    </>
  );
}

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

export function AddUserButton({ workers }: { workers: WorkerOption[] }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <UserPlus />
        {t.settings.addUserButton}
      </Button>
      <ActionDialog
        open={open}
        onOpenChange={setOpen}
        title={t.settings.addUser}
        fields={["name", "email", "password", "role", "workerId"]}
        submitLabel={t.settings.addUser}
        successMessage={t.settings.userAdded}
        onSubmit={(data) => createUser(data)}
      >
        {(error) => (
          <>
            <Field id="name" label={t.common.name} error={error}>
              <Input id="name" name="name" placeholder={t.settings.fullName} autoComplete="off" />
            </Field>
            <Field id="email" label={t.common.email} error={error}>
              <Input id="email" name="email" type="email" placeholder="name@cmt.local" autoComplete="off" />
            </Field>
            <Field id="password" label={t.common.password} error={error}>
              <Input id="password" name="password" type="password" placeholder={t.settings.atLeast(MIN_PASSWORD_LENGTH)} autoComplete="new-password" />
            </Field>
            <RoleFields error={error} defaultRole="SUPERVISOR" workers={workers} />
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
export function UserRowActions({
  user, isSelf, workers,
}: { user: SettingsUser; isSelf: boolean; workers: WorkerOption[] }) {
  const { t } = useI18n();
  const [roleOpen, setRoleOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [activeOpen, setActiveOpen] = useState(false);
  const active = !user.banned;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={t.common.actionsFor(user.name)} />}>
          <MoreHorizontal />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem disabled={isSelf} onClick={() => setRoleOpen(true)}>{t.settings.changeRole}</DropdownMenuItem>
          <DropdownMenuItem onClick={() => setPasswordOpen(true)}>{t.settings.resetPasswordMenu}</DropdownMenuItem>
          <DropdownMenuItem
            variant={active ? "destructive" : "default"}
            disabled={isSelf}
            onClick={() => setActiveOpen(true)}
          >
            {active ? t.settings.deactivate : t.settings.reactivate}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {isSelf && <span className="sr-only">{t.settings.selfNote}</span>}

      <ActionDialog
        open={roleOpen}
        onOpenChange={setRoleOpen}
        title={t.settings.changeRoleFor(user.name)}
        description={t.settings.roleHelp}
        fields={["role", "workerId"]}
        submitLabel={t.settings.saveRole}
        successMessage={t.settings.roleUpdated}
        onSubmit={(data) => updateUserRole(user.id, data.role, data.workerId)}
      >
        {(error) => (
          <RoleFields
            error={error}
            defaultRole={user.role}
            defaultWorkerId={user.worker?.id}
            workers={user.worker ? [user.worker, ...workers] : workers}
          />
        )}
      </ActionDialog>

      <ActionDialog
        open={passwordOpen}
        onOpenChange={setPasswordOpen}
        title={t.settings.resetFor(user.name)}
        description={t.settings.resetHint}
        fields={["newPassword"]}
        submitLabel={t.settings.resetPassword}
        successMessage={t.settings.passwordReset}
        onSubmit={(data) => resetUserPassword(user.id, data.newPassword)}
      >
        {(error) => (
          <Field id="newPassword" label={t.settings.newPassword} error={error}>
            <Input id="newPassword" name="newPassword" type="password" placeholder={t.settings.atLeast(MIN_PASSWORD_LENGTH)} autoComplete="new-password" />
          </Field>
        )}
      </ActionDialog>

      <ConfirmDialog
        open={activeOpen}
        onOpenChange={setActiveOpen}
        title={active ? t.settings.deactivateTitle(user.name) : t.settings.reactivateTitle(user.name)}
        description={
          active
            ? t.settings.deactivateText
            : t.settings.reactivateText
        }
        confirmLabel={active ? t.settings.deactivate : t.settings.reactivate}
        successMessage={active ? t.settings.deactivated : t.settings.reactivated}
        onConfirm={() => toggleUserActive(user.id, !active)}
      />
    </>
  );
}
