/**
 * Languages and the rule that picks one. Plain data: safe on client, server and in drizzle-kit.
 */
export const LOCALES = ["en", "id"] as const;
export type Locale = (typeof LOCALES)[number];

/** Language of the last person who used this device. Read when signed out, and by offline.html. */
export const LOCALE_COOKIE = "cmt_locale";
/** Set when someone switches language on the sign-in page; the next sign-in saves it to that account. */
export const LOCALE_PICK_COOKIE = "cmt_locale_pick";
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;
export const LOCALE_PICK_MAX_AGE = 60 * 30;

/** Sign-in page on a device nobody has used yet. */
export const SIGNED_OUT_LOCALE: Locale = "id";

export const isLocale = (value: unknown): value is Locale => LOCALES.includes(value as Locale);

/** The user's own choice, or the default for their role until they make one. */
export const effectiveLocale = (preferred: unknown, role: string | null | undefined): Locale =>
  isLocale(preferred) ? preferred : role === "OWNER" ? "en" : "id";
