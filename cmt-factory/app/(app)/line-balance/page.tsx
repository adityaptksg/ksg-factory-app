import { Card, CardContent } from "@/components/ui/card";
import { requireUser } from "@/lib/guards";

export default async function Page() {
  await requireUser();
  return (
    <>
      <h1 className="text-2xl font-semibold">Line Balance</h1>
      <Card className="mt-4">
        <CardContent className="pt-6 text-sm text-muted-foreground">
          This module will be built in an upcoming loop.
        </CardContent>
      </Card>
    </>
  );
}
