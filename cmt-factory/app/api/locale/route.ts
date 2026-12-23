import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { apiError, json } from "@/lib/api-guard";
import { db } from "@/lib/db";
import { user } from "@/lib/db/schema";
import { getSession } from "@/lib/guards";
import {
  LOCALES, LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE, LOCALE_PICK_COOKIE, LOCALE_PICK_MAX_AGE,
} from "@/lib/i18n/config";
import { getI18n } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ locale: z.enum(LOCALES) });

/**
 * The EN | ID switch. Open to everyone, including the sign-in page. Signed in: saved on the
 * caller's own account. Signed out: remembered on this device and saved by the next sign-in.
 */
export async function POST(req: Request) {
  const body = bodySchema.safeParse(await req.json().catch(() => null));
  if (!body.success) return apiError(400, (await getI18n()).t.errors.invalidRequest);
  const { locale } = body.data;

  const session = await getSession();
  const jar = await cookies();
  jar.set(LOCALE_COOKIE, locale, { path: "/", sameSite: "lax", maxAge: LOCALE_COOKIE_MAX_AGE });
  if (session) {
    db.update(user).set({ preferredLocale: locale }).where(eq(user.id, session.user.id)).run();
  } else {
    jar.set(LOCALE_PICK_COOKIE, locale, { path: "/", sameSite: "lax", httpOnly: true, maxAge: LOCALE_PICK_MAX_AGE });
  }
  return json({ ok: true, locale });
}
