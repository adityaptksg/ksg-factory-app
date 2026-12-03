import { Card, CardContent } from "@/components/ui/card";
import { requireRole } from "@/lib/guards";

export default async function Page() {
  // Defense in depth: layouts are not re-run on every client navigation, so the page checks too.
  await requireRole(["OWNER", "ADMIN"]);
  return (
    <>
      <h1 className="text-2xl font-semibold">Settings</h1>
      <Card className="mt-4">
        <CardContent className="pt-6 text-sm text-muted-foreground">
          This module will be built in an upcoming loop.
        </CardContent>
      </Card>
    </>
  );
}
