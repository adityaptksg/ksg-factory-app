# Project rules

## Language — STRICT (bilingual: English `en` + Bahasa Indonesia `id`)
Every text a user can see in `cmt-factory/` must exist in both languages. Never hard-code a visible string.

- **Where texts live:** `lib/i18n/messages/en.ts` (source) and `lib/i18n/messages/id.ts`. Add each new text to both; a missing Indonesian text fails the type check (`npx tsc --noEmit`) and the build.
- **How to use them:** server code `const { t, f } = await getI18n()` (`@/lib/i18n/server`); client components `const { t, f } = useI18n()` (`@/components/i18n-provider`). `t` = texts, `f` = numbers, money, dates, distances and hours. Do not format these by hand.
- **Applies to everything user-facing:** headings, navigation, buttons, form labels and placeholders, table headers, badges, validation and server error messages, GPS messages, toasts, empty states, `aria-label`s, page titles, and the A4 print pages. Prints follow the language of the person printing.
- **Validation schemas** are functions of `t` (`workerSchema(t)`), so errors come out in the caller's language.
- **Indonesian wording:** natural, everyday garment-factory terms ("Absen Masuk", "Hasil Produksi", "Rework / Perbaikan"), not literal translations. Address the reader as "Anda".
- **Never translate stored values:** database enums (`PENDING`, `PRESENT`, …), expense categories, error codes and permission keys stay as they are. Translate only their labels, through `t.enums`.
- **Never put the language in the URL.** Routes stay the same in both languages.

Which language a user sees:
- The one they picked with the `EN | ID` switch, saved in `user.preferred_locale`.
- If they never picked one: `OWNER` → English; `ADMIN`, `SUPERVISOR`, `EMPLOYEE` → Bahasa Indonesia.
- Signed out: the language last used on that device (cookie `cmt_locale`), otherwise Bahasa Indonesia.

Seed data, code comments, logs and scripts stay in English. Text typed by users (names, notes, operation names) is shown as typed.
