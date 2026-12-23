import type { Locale } from "./config";
import { createFormatters, type Formatters } from "./format";
import { en, type Messages } from "./messages/en";
import { id } from "./messages/id";

export type { Locale, Formatters, Messages };

/** `t` holds every visible text, `f` formats numbers and dates. */
export type I18n = { locale: Locale; t: Messages; f: Formatters };

const I18N: Record<Locale, I18n> = {
  en: { locale: "en", t: en, f: createFormatters("en") },
  id: { locale: "id", t: id, f: createFormatters("id") },
};

/** Client-safe. Components use useI18n(); server code uses getI18n() from lib/i18n/server.ts. */
export const i18nFor = (locale: Locale): I18n => I18N[locale];
