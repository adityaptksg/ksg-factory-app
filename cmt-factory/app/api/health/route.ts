import { NextResponse } from "next/server";
import { sqlite } from "@/lib/db";

// Health check for Railway (and anyone curious): "ok" when the app can reach its database.
// Public, holds no data. Always live, never cached.
export const dynamic = "force-dynamic";

export function GET() {
  try {
    sqlite.prepare("SELECT 1").get();
    return NextResponse.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ status: "error" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
