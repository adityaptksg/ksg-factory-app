import { Card, CardContent } from "@/components/ui/card";
import { requireUser } from "@/lib/guards";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await requireUser();
  const { denied } = await searchParams;
  return (
    <>
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      {denied === "1" && (
        <div
          role="alert"
          className="mt-4 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          Access denied for that page.
        </div>
      )}
      <Card className="mt-4">
        <CardContent className="pt-6 text-sm text-muted-foreground">
          This module will be built in an upcoming loop.
        </CardContent>
      </Card>
    </>
  );
}
