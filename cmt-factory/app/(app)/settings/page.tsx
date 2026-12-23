import { requireOwner } from "@/lib/guards";
import { listUnlinkedWorkers, listUsers } from "@/lib/data/users";
import { getFactorySettings } from "@/lib/data/factory-settings";
import { FactorySettingsForm } from "@/components/settings/factory-settings-form";
import { type UserRole } from "@/lib/finance-labels";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { AddUserButton, UserRowActions } from "@/components/settings/user-dialogs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { latestBackup } from "@/lib/backups";
import { Download } from "lucide-react";
import { getI18n } from "@/lib/i18n/server";

const isRole = (r: string | null): r is UserRole => r != null && r in ROLE_TONES;
const ROLE_TONES = { OWNER: "warning", ADMIN: "violet", SUPERVISOR: "info", EMPLOYEE: "neutral" } as const;

export default async function SettingsPage() {
  const { t, f } = await getI18n();
  // Defense in depth: layouts are not re-run on every client navigation, so the page checks too.
  const session = await requireOwner();
  const [users, workers] = await Promise.all([listUsers(), listUnlinkedWorkers()]);
  const backup = latestBackup();

  return (
    <>
      <section aria-labelledby="users-heading">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 id="users-heading" className="text-base font-semibold">{t.settings.users}</h2>
            <p className="text-sm text-muted-foreground">{t.settings.usersHint}</p>
          </div>
          <AddUserButton workers={workers} />
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t.common.name}</TableHead>
              <TableHead>{t.common.email}</TableHead>
              <TableHead>{t.common.role}</TableHead>
              <TableHead>{t.common.status}</TableHead>
              <TableHead className="w-12"><span className="sr-only">{t.common.actions}</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((u) => {
              const role: UserRole = isRole(u.role) ? u.role : "SUPERVISOR";
              const isSelf = u.id === session.user.id;
              return (
                <TableRow key={u.id}>
                  <TableCell className="font-medium">
                    {u.name}
                    {isSelf && <span className="ml-2 text-xs text-muted-foreground">{t.settings.you}</span>}
                  </TableCell>
                  <TableCell>{u.email}</TableCell>
                  <TableCell>
                    <Badge variant={ROLE_TONES[role]}>{t.enums.role[role]}</Badge>
                    {role === "EMPLOYEE" && (
                      <span className="ml-2 text-xs text-muted-foreground">
                        {u.workerName ? <>{u.workerName} <span className="font-mono">{u.workerCode}</span></> : t.settings.noWorker}
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant={u.banned ? "danger" : "success"}>{u.banned ? t.settings.banned : t.common.active}</Badge>
                  </TableCell>
                  <TableCell>
                    <UserRowActions
                      user={{
                        id: u.id, name: u.name, email: u.email, role, banned: Boolean(u.banned),
                        worker: u.workerId && u.workerName && u.workerCode
                          ? { id: u.workerId, name: u.workerName, employeeCode: u.workerCode }
                          : null,
                      }}
                      isSelf={isSelf}
                      workers={workers}
                    />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </section>

      <Card className="mt-8" aria-labelledby="location-heading">
        <CardHeader>
          <CardTitle id="location-heading">{t.settings.locationTitle}</CardTitle>
          <CardDescription>
            {t.settings.locationHint}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FactorySettingsForm settings={getFactorySettings()} />
        </CardContent>
      </Card>

      <Card className="mt-8" aria-labelledby="backup-heading">
        <CardHeader>
          <CardTitle id="backup-heading">{t.settings.backupTitle}</CardTitle>
          <CardDescription>
            {t.settings.backupHint}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm text-muted-foreground">
            {backup
              ? <>{t.settings.latestBackup} <span className="font-medium text-foreground">{backup.name}</span> {t.settings.backupInfo(f.number(backup.size / 1024, 1), f.printDate(backup.modifiedAt))}</>
              : t.settings.noBackup}
          </p>
          {/* Styled link, not <Button> inside <a>: a button nested in a link is invalid HTML. */}
          {backup && (
            <a href="/api/backup" download className={buttonVariants()}>
              <Download aria-hidden="true" />
              {t.settings.download}
            </a>
          )}
        </CardContent>
      </Card>
    </>
  );
}
