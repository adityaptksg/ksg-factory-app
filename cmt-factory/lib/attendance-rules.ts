/**
 * Pure rules for clock-in, lateness and distance. No database access, safe on client and server.
 */
export const FACTORY_TZ = "Asia/Jakarta";

/**
 * A finished day shorter than this is recorded as Half-Day. Half-Day counts as 4 hours and a
 * full day as 8 across the app, so 6 is the midpoint: a day goes to whichever it is closer to.
 */
export const FULL_DAY_MIN_HOURS = 6;

/** A clock-in still open after this long was forgotten, not an overnight shift. */
export const OPEN_PUNCH_MAX_HOURS = 16;

const EARTH_RADIUS_M = 6_371_008.8;

/** Great-circle distance in metres (Haversine formula). */
export function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(a)));
}

const TIME = new Intl.DateTimeFormat("en-GB", {
  timeZone: FACTORY_TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

/** Instant → "HH:MM" on the factory clock. */
export const factoryTime = (instant: Date): string => TIME.format(instant);

const minutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

/** Late only after the grace period has fully passed: 08:00 + 15 min → 08:15 is on time, 08:16 is late. */
export const isLate = (clockIn: string, shiftStart: string, graceMinutes: number): boolean =>
  minutes(clockIn) > minutes(shiftStart) + graceMinutes;

/** Elapsed hours, 2 decimals. */
export const hoursBetween = (from: Date, to: Date): number =>
  Number((Math.max(0, to.getTime() - from.getTime()) / 3_600_000).toFixed(2));

/** "2026-12-05" + 3 → "2026-12-08" (pure date arithmetic, no timezone shift). */
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Every date from start to end, inclusive. */
export function eachDate(start: string, end: string): string[] {
  const out: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) out.push(d);
  return out;
}
