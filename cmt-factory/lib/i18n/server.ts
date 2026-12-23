import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { user } from "@/lib/db/schema";
import { getSession } from "@/lib/guards";
import { LOCALE_COOKIE, SIGNED_OUT_LOCALE, effectiveLocale, isLocale, type Locale } from "./config";
import { i18nFor } from "./index";

/** Signed in: the account's language. Signed out: the language last used on this device. */
export const getLocale = cache(async (): Promise<Locale> => {
  const session = await getSession();
  if (session) {
    const row = db.select({ preferred: user.preferredLocale }).from(user).where(eq(user.id, session.user.id)).get();
    return effectiveLocale(row?.preferred, session.user.role);
  }
  const saved = (await cookies()).get(LOCALE_COOKIE)?.value;
  return isLocale(saved) ? saved : SIGNED_OUT_LOCALE;
});

/** Texts and formatters for pages, server actions and API routes. */
export const getI18n = async () => i18nFor(await getLocale());
