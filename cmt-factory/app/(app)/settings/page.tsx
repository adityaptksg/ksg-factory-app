import { requireOwner } from "@/lib/guards";
import { listUsers } from "@/lib/data/users";
import { ROLE_LABELS, type UserRole } from "@/lib/finance-labels";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { AddUserButton, UserRowActions } from "@/components/settings/user-dialogs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { latestBackup } from "@/lib/backups";
import { Download } from "lucide-react";

const isRole = (r: string | null): r is UserRole => r === "OWNER" || r === "ADMIN" || r === "SUPERVISOR";

export default async function SettingsPage() {
  // Defense in depth: layouts are not re-run on every client navigation, so the page checks too.
  const session = await requireOwner();
  const users = await listUsers();
  const backup = latestBackup();

  return (
    <>
      <section aria-labelledby="users-heading">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 id="users-heading" className="text-base font-semibold">Users</h2>
            <p className="text-sm text-muted-foreground">People who can sign in, and what they can see.</p>
          </div>
          <AddUserButton />
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-12"><span className="sr-only">Actions</span></TableHead>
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
                    {isSelf && <span className="ml-2 text-xs text-muted-foreground">(you)</span>}
                  </TableCell>
                  <TableCell>{u.email}</TableCell>
                  <TableCell><Badge variant={role === "OWNER" ? "warning" : role === "ADMIN" ? "violet" : "info"}>{ROLE_LABELS[role]}</Badge></TableCell>
                  <TableCell>
                    <Badge variant={u.banned ? "danger" : "success"}>{u.banned ? "Banned" : "Active"}</Badge>
                  </TableCell>
                  <TableCell>
                    <UserRowActions
                      user={{ id: u.id, name: u.name, email: u.email, role, banned: Boolean(u.banned) }}
                      isSelf={isSelf}
                    />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </section>

      <Card className="mt-8" aria-labelledby="backup-heading">
        <CardHeader>
          <CardTitle id="backup-heading">Database Backup</CardTitle>
          <CardDescription>
            A backup is made automatically every time the app is started. Backups older than 30 days are deleted.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm text-muted-foreground">
            {backup
              ? <>Latest backup: <span className="font-medium text-foreground">{backup.name}</span> ({(backup.size / 1024).toFixed(1)} KB, made {backup.modifiedAt.toLocaleString("en-GB")})</>
              : "No backup yet. One will be made the next time the app is started."}
          </p>
          {/* Styled link, not <Button> inside <a>: a button nested in a link is invalid HTML. */}
          {backup && (
            <a href="/api/backup" download className={buttonVariants()}>
              <Download aria-hidden="true" />
              Download Latest DB Backup
            </a>
          )}
        </CardContent>
      </Card>
    </>
  );
}
