import { NextResponse } from "next/server";
import fs from "node:fs";
import { Readable } from "node:stream";
import { getSession } from "@/lib/guards";
import { getI18n } from "@/lib/i18n/server";
import { latestBackup } from "@/lib/backups";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/** OWNER only. Signed out: 401 Unauthorized. SUPERVISOR or ADMIN: 403 Forbidden. */
export async function GET() {
  const session = await getSession();
  if (!session) return new NextResponse((await getI18n()).t.errors.unauthorizedTitle, { status: 401, headers: NO_STORE });
  if (session.user.role !== "OWNER") return new NextResponse((await getI18n()).t.errors.forbidden, { status: 403, headers: NO_STORE });

  // Today's backup (made at server start); if today's failed, the most recent one before it.
  const backup = latestBackup();
  if (!backup) {
    return new NextResponse((await getI18n()).t.errors.noBackup, { status: 404, headers: NO_STORE });
  }

  const stream = Readable.toWeb(fs.createReadStream(backup.fullPath)) as ReadableStream<Uint8Array>;
  return new NextResponse(stream, {
    status: 200,
    headers: {
      "Content-Type": "application/x-sqlite3",
      "Content-Length": String(backup.size),
      "Content-Disposition": `attachment; filename="${backup.downloadName}"`,
      "Cache-Control": "no-store",
    },
  });
}
