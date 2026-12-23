import "server-only";
import { and, eq, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { db } from "./db";
import { loginThrottle } from "./db/schema";

/*
 * Blocks repeated failed password guesses. Kept in the database, so a restart does not
 * reset a lock. Two counters per failed sign-in:
 *
 *   per account  5 failures within 15 minutes -> that email is locked for 15 minutes
 *   per address 20 failures within 15 minutes -> that client IP is locked for 15 minutes
 *
 * While locked, every sign-in for that email (or from that address) is refused, even with
 * the right password, so guessing cannot continue. Unknown emails are counted the same way,
 * so a lock never reveals whether an account exists. A successful sign-in clears the
 * account counter; the Owner resetting a password clears it too.
 */
export const LOGIN_LIMITS = {
  account: { maxFailures: 5 },
  address: { maxFailures: 20 },
  windowMs: 15 * 60 * 1000,
  lockMs: 15 * 60 * 1000,
} as const;

export const emailKey = (email: string) => `email:${email.trim().toLowerCase()}`;
export const ipKey = (ip: string) => `ip:${ip}`;

/** Milliseconds until every given key is unlocked; 0 when none is locked. */
export async function lockRemainingMs(keys: string[]): Promise<number> {
  if (keys.length === 0) return 0;
  const now = Date.now();
  const rows = await db
    .select({ lockedUntil: loginThrottle.lockedUntil })
    .from(loginThrottle)
    .where(inArray(loginThrottle.key, keys));
  return Math.max(0, ...rows.map((r) => (r.lockedUntil ?? 0) - now));
}

/** Counts one failed sign-in against the key; locks it when the limit is reached. */
export async function recordFailure(key: string, maxFailures: number): Promise<void> {
  const now = Date.now();
  const windowOpen = now - LOGIN_LIMITS.windowMs;
  // SQLite evaluates every SET expression against the old row, so both CASEs see the same state.
  const [row] = await db
    .insert(loginThrottle)
    .values({ key, failures: 1, windowStart: now })
    .onConflictDoUpdate({
      target: loginThrottle.key,
      set: {
        failures: sql`CASE WHEN ${loginThrottle.windowStart} <= ${windowOpen} THEN 1 ELSE ${loginThrottle.failures} + 1 END`,
        windowStart: sql`CASE WHEN ${loginThrottle.windowStart} <= ${windowOpen} THEN ${now} ELSE ${loginThrottle.windowStart} END`,
      },
    })
    .returning({ failures: loginThrottle.failures });

  if (row && row.failures >= maxFailures) {
    // Lock, and start a fresh count for when the lock ends.
    await db
      .update(loginThrottle)
      .set({ failures: 0, windowStart: now, lockedUntil: now + LOGIN_LIMITS.lockMs })
      .where(eq(loginThrottle.key, key));
  }

  // Housekeeping: drop rows whose window and lock have both passed.
  await db
    .delete(loginThrottle)
    .where(
      and(
        lt(loginThrottle.windowStart, windowOpen),
        or(isNull(loginThrottle.lockedUntil), lt(loginThrottle.lockedUntil, now)),
      ),
    );
}

export async function clearFailures(key: string): Promise<void> {
  await db.delete(loginThrottle).where(eq(loginThrottle.key, key));
}

export const retryMinutes = (ms: number): number => Math.max(1, Math.ceil(ms / 60000));

/** "Try again in 12 minutes." For API callers; the sign-in page builds its own text from the minutes. */
export function retryMessage(ms: number): string {
  const minutes = retryMinutes(ms);
  return `Too many failed sign-in attempts. Try again in ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`;
}
