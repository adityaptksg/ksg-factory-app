import { requireUser } from "@/lib/guards";
import { hasPermission, type Role } from "@/lib/permissions";
import { listBuyers } from "@/lib/data/buyers";
import { formatIDR } from "@/lib/resources-labels";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { AddBuyerButton } from "@/components/resources/buyer-form-dialog";
import { BuyerRowActions } from "@/components/resources/buyer-row-actions";

export default async function BuyersPage() {
  const session = await requireUser();
  const canWrite = await hasPermission(session.user.role as Role, "resources.write");
  // Projection: defaultCmtRate is not selected for supervisors.
  const rows = await listBuyers(canWrite);

  return (
    <section aria-labelledby="buyers-heading">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 id="buyers-heading" className="text-lg font-medium">Buyers</h2>
        {canWrite && <AddBuyerButton />}
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Contact</TableHead>
            <TableHead>Phone</TableHead>
            <TableHead>Email</TableHead>
            {canWrite && <TableHead className="text-right">Default CMT Rate</TableHead>}
            {canWrite && <TableHead className="w-12"><span className="sr-only">Actions</span></TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 && (
            <TableRow>
              <TableCell colSpan={canWrite ? 6 : 4} className="py-8 text-center text-muted-foreground">
                No buyers yet.
              </TableCell>
            </TableRow>
          )}
          {rows.map((b) => {
            const pricing = "defaultCmtRate" in b ? { defaultCmtRate: b.defaultCmtRate } : null;
            return (
              <TableRow key={b.id}>
                <TableCell className="font-medium">
                  {b.name}
                  {!b.isActive && <Badge variant="outline" className="ml-2">Inactive</Badge>}
                </TableCell>
                <TableCell>{b.contactName ?? "—"}</TableCell>
                <TableCell>{b.phone ?? "—"}</TableCell>
                <TableCell>{b.email ?? "—"}</TableCell>
                {pricing && (
                  <>
                    <TableCell className="text-right tabular-nums">{formatIDR(pricing.defaultCmtRate)}</TableCell>
                    <TableCell>
                      <BuyerRowActions
                        isActive={b.isActive}
                        buyer={{
                          id: b.id,
                          name: b.name,
                          contactName: b.contactName,
                          phone: b.phone,
                          email: b.email,
                          defaultCmtRate: pricing.defaultCmtRate,
                        }}
                      />
                    </TableCell>
                  </>
                )}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </section>
  );
}
