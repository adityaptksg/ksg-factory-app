import { requireOwner } from "@/lib/guards";
import { listUsers } from "@/lib/data/users";
import { ROLE_LABELS, type UserRole } from "@/lib/finance-labels";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { AddUserButton, UserRowActions } from "@/components/settings/user-dialogs";

const isRole = (r: string | null): r is UserRole => r === "OWNER" || r === "ADMIN" || r === "SUPERVISOR";

export default async function SettingsPage() {
  // Defense in depth: layouts are not re-run on every client navigation, so the page checks too.
  const session = await requireOwner();
  const users = await listUsers();

  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Settings</h1>
        <AddUserButton />
      </div>
      <section aria-labelledby="users-heading" className="mt-6">
        <h2 id="users-heading" className="mb-3 text-lg font-medium">Users</h2>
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
                  <TableCell><Badge variant="outline">{ROLE_LABELS[role]}</Badge></TableCell>
                  <TableCell>
                    <Badge variant={u.banned ? "destructive" : "secondary"}>{u.banned ? "Banned" : "Active"}</Badge>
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
    </>
  );
}
