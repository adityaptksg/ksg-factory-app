import type { Locale } from "./config";

/**
 * Numbers, money, dates and durations as each language writes them.
 * English: 1,234.5 and "Thu, 3 Dec 2026". Indonesian: 1.234,5 and "Kam, 3 Des 2026".
 */
const TZ = "Asia/Jakarta";
const TAGS = { en: { number: "en-US", date: "en-GB" }, id: { number: "id-ID", date: "id-ID" } } as const;

export function createFormatters(locale: Locale) {
  const tag = TAGS[locale];
  const money = new Intl.NumberFormat(tag.number, {
    style: "currency", currency: "IDR", currencyDisplay: "narrowSymbol", maximumFractionDigits: 0,
  });
  const day = new Intl.DateTimeFormat(tag.date, { timeZone: TZ, day: "numeric", month: "short", year: "numeric" });
  // Business dates are plain "YYYY-MM-DD" text, so they are read and written in UTC: no timezone shift.
  const business = new Intl.DateTimeFormat(tag.date, {
    timeZone: "UTC", weekday: "short", day: "numeric", month: "short", year: "numeric",
  });
  const businessShort = new Intl.DateTimeFormat(tag.date, { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });
  // Clock times use "08:05" in both languages, matching the time inputs.
  const clock = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const utc = (date: string) => new Date(`${date}T00:00:00Z`);
  const number = (value: number, maximumFractionDigits = 2) =>
    new Intl.NumberFormat(tag.number, { maximumFractionDigits }).format(value);

  return {
    number,
    /** 85000 → "Rp 85,000" / "Rp 85.000" */
    idr: (value: number | null | undefined) => (value == null ? "—" : money.format(value)),
    /** Instant → "12 Jan 2025" in factory time. */
    date: (value: Date | null | undefined) => (value ? day.format(value) : "—"),
    /** "2026-12-03" → "Thu, 3 Dec 2026" */
    businessDate: (date: string) => business.format(utc(date)),
    /** "2026-12-03" → "Thu, 3 Dec" */
    shortDate: (date: string) => businessShort.format(utc(date)),
    /** Instant → "7 Dec 2026, 14:05" in factory time. */
    printDate: (value: Date = new Date()) => `${day.format(value)}, ${clock.format(value)}`,
    /** 1234.5 → "1,235 m"; 12 500 → "12.5 km" */
    distance: (meters: number) => (meters >= 10_000 ? `${number(meters / 1000, 1)} km` : `${number(meters, 0)} m`),
    /** 8.25 → "8 h 15 min" / "8 jam 15 menit" */
    hours: (hours: number) => {
      const total = Math.round(hours * 60);
      const h = Math.floor(total / 60);
      const m = total % 60;
      const [hUnit, mUnit] = locale === "id" ? ["jam", "menit"] : ["h", "min"];
      if (h === 0) return `${m} ${mUnit}`;
      return m === 0 ? `${h} ${hUnit}` : `${h} ${hUnit} ${m} ${mUnit}`;
    },
  };
}

export type Formatters = ReturnType<typeof createFormatters>;
