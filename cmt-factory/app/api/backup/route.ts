import { NextResponse } from "next/server";
import fs from "node:fs";
import { Readable } from "node:stream";
import { getSession } from "@/lib/guards";
import { latestBackup } from "@/lib/backups";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** OWNER only. Everyone else — signed out, SUPERVISOR, ADMIN — gets 403 Forbidden. */
export async function GET() {
  const session = await getSession();
  if (!session || session.user.role !== "OWNER") {
    return new NextResponse("Forbidden", { status: 403 });
  }

  const backup = latestBackup();
  if (!backup) {
    return new NextResponse("No backup found. Run \"npm run db:backup\" first.", { status: 404 });
  }

  const stream = Readable.toWeb(fs.createReadStream(backup.fullPath)) as ReadableStream<Uint8Array>;
  return new NextResponse(stream, {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.sqlite3",
      "Content-Length": String(backup.size),
      "Content-Disposition": `attachment; filename="${backup.name}"`,
      "Cache-Control": "no-store",
    },
  });
}
