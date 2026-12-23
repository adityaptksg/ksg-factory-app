import { requireUser } from "@/lib/guards";
import { hasPermission, type Role } from "@/lib/permissions";
import { listBuyers } from "@/lib/data/buyers";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { TableEmpty } from "@/components/empty-state";
import { AddBuyerButton } from "@/components/resources/buyer-form-dialog";
import { BuyerRowActions } from "@/components/resources/buyer-row-actions";
import { getI18n } from "@/lib/i18n/server";

export default async function BuyersPage() {
  const { t, f } = await getI18n();
  const session = await requireUser();
  const canWrite = await hasPermission(session.user.role as Role, "resources.write");
  // Projection: defaultCmtRate is not selected for supervisors.
  const rows = await listBuyers(canWrite);

  return (
    <section aria-labelledby="buyers-heading">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 id="buyers-heading" className="text-lg font-medium">{t.resources.buyers}</h2>
        {canWrite && <AddBuyerButton />}
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t.common.name}</TableHead>
            <TableHead>{t.resources.contact}</TableHead>
            <TableHead>{t.common.phone}</TableHead>
            <TableHead>{t.common.email}</TableHead>
            {canWrite && <TableHead className="text-right">{t.resources.defaultRate}</TableHead>}
            {canWrite && <TableHead className="w-12"><span className="sr-only">{t.common.actions}</span></TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 && (
            <TableEmpty colSpan={canWrite ? 6 : 4} title={t.resources.noBuyers} hint={t.resources.noBuyersHint} />
          )}
          {rows.map((b) => {
            const pricing = "defaultCmtRate" in b ? { defaultCmtRate: b.defaultCmtRate } : null;
            return (
              <TableRow key={b.id}>
                <TableCell className="font-medium">
                  {b.name}
                  {!b.isActive && <Badge variant="neutral" className="ml-2">{t.common.inactive}</Badge>}
                </TableCell>
                <TableCell>{b.contactName ?? "—"}</TableCell>
                <TableCell>{b.phone ?? "—"}</TableCell>
                <TableCell>{b.email ?? "—"}</TableCell>
                {pricing && (
                  <>
                    <TableCell className="text-right tabular-nums">{f.idr(pricing.defaultCmtRate)}</TableCell>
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
