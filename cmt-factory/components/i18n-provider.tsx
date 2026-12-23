"use client";

import { createContext, useContext, useState } from "react";
import { i18nFor, type I18n, type Locale } from "@/lib/i18n";
import { SIGNED_OUT_LOCALE } from "@/lib/i18n/config";

const LocaleContext = createContext<Locale>(SIGNED_OUT_LOCALE);

export function I18nProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}

/** Texts (`t`) and formatters (`f`) in the language the server chose for this page. */
export const useI18n = (): I18n => i18nFor(useContext(LocaleContext));

/** State for a message on the page, such as an error. Switching the language clears it, so no old-language text stays behind. */
export function useMessage<T>(): [T | null, (value: T | null) => void] {
  const locale = useContext(LocaleContext);
  const [message, setMessage] = useState<{ locale: Locale; value: T } | null>(null);
  return [
    message?.locale === locale ? message.value : null,
    (value) => setMessage(value === null ? null : { locale, value }),
  ];
}
