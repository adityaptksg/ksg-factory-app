import "server-only";
import { and, desc, eq, gte, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { attendance, timePunches } from "@/lib/db/schema";
import { getFactorySettings } from "@/lib/data/factory-settings";
import type { I18n } from "@/lib/i18n";
import { toDateInput } from "@/lib/orders-labels";
import {
  FULL_DAY_MIN_HOURS, OPEN_PUNCH_MAX_HOURS, factoryTime, haversineMeters, hoursBetween, isLate,
} from "@/lib/attendance-rules";

type Conn = Pick<typeof db, "select">;

/**
 * The punch the employee is working on: today's, else one from the previous business day that
 * is still open and recent (a shift that ran past midnight). Null = not clocked in.
 */
export function currentPunch(conn: Conn, workerId: string, now: Date) {
  const today = conn
    .select()
    .from(timePunches)
    .where(and(eq(timePunches.workerId, workerId), eq(timePunches.workDate, toDateInput(now))))
    .get();
  if (today) return today;
  return (
    conn
      .select()
      .from(timePunches)
      .where(and(
        eq(timePunches.workerId, workerId),
        isNull(timePunches.clockOutAt),
        gte(timePunches.clockInAt, new Date(now.getTime() - OPEN_PUNCH_MAX_HOURS * 3_600_000)),
      ))
      .orderBy(desc(timePunches.clockInAt))
      .get() ?? null
  );
}

export type PunchInput = { action: "in" | "out"; latitude: number; longitude: number; accuracy?: number | null };
export type PunchResult =
  | { ok: true; message: string; distance: number }
  | { ok: false; status: 409 | 422; code: string; error: string; distance?: number };

/**
 * Records a clock-in or clock-out. The distance check runs here, on the server, against the
 * saved factory location; the phone only supplies its coordinates.
 *
 * The same transaction updates the day's `attendance` row, which is what payroll reads.
 * A status set by a supervisor always wins over the automatic one, except Absent and Leave:
 * those are contradicted by the employee being verified at the factory. An automatic row is
 * recognised by recorded_by being the employee's own account.
 */
export function recordPunch(
  who: { userId: string; workerId: string }, input: PunchInput, { t, f }: I18n, now = new Date(),
): PunchResult {
  const settings = getFactorySettings();
  if (settings.latitude == null || settings.longitude == null) {
    return { ok: false, status: 409, code: "NO_FACTORY_LOCATION", error: t.portal.noFactoryLocation };
  }
  const raw = haversineMeters(settings.latitude, settings.longitude, input.latitude, input.longitude);
  const distance = Number(raw.toFixed(1));
  if (raw > settings.radiusMeters) {
    const outside = input.action === "in" ? t.portal.outsideIn : t.portal.outsideOut;
    return {
      ok: false, status: 422, code: "OUTSIDE_RADIUS", distance,
      error: outside(f.distance(distance), f.distance(settings.radiusMeters)),
    };
  }

  const { userId, workerId } = who;
  const accuracy = input.accuracy ?? null;
  const time = factoryTime(now);

  return db.transaction((tx): PunchResult => {
    const punch = currentPunch(tx, workerId, now);
    const conflict = (code: string, error: string): PunchResult => ({ ok: false, status: 409, code, error });

    if (input.action === "in") {
      if (punch?.clockOutAt) return conflict("ALREADY_DONE", t.portal.alreadyDone);
      if (punch) return conflict("ALREADY_IN", t.portal.alreadyIn(factoryTime(punch.clockInAt)));

      const workDate = toDateInput(now);
      const status = isLate(time, settings.shiftStart, settings.lateGraceMinutes) ? "LATE" : "PRESENT";
      tx.insert(timePunches)
        .values({
          workDate, workerId, clockInAt: now, clockInLat: input.latitude, clockInLng: input.longitude,
          clockInAccuracy: accuracy, clockInDistance: distance,
        })
        .run();

      const day = and(eq(attendance.workerId, workerId), eq(attendance.attendanceDate, workDate));
      const existing = tx.select({ status: attendance.status }).from(attendance).where(day).get();
      if (!existing) {
        tx.insert(attendance)
          .values({ attendanceDate: workDate, workerId, status, checkIn: time, hoursWorked: 0, recordedBy: userId })
          .run();
      } else if (existing.status === "ABSENT" || existing.status === "LEAVE") {
        tx.update(attendance)
          .set({ status, checkIn: time, checkOut: null, hoursWorked: 0, recordedBy: userId })
          .where(day)
          .run();
      } else {
        tx.update(attendance).set({ checkIn: time }).where(day).run();
      }
      return { ok: true, distance, message: t.portal.inDone(time, status === "LATE") };
    }

    if (!punch) return conflict("NOT_IN", t.portal.notInYet);
    if (punch.clockOutAt) return conflict("ALREADY_DONE", t.portal.alreadyOut(factoryTime(punch.clockOutAt)));

    const hours = hoursBetween(punch.clockInAt, now);
    tx.update(timePunches)
      .set({
        clockOutAt: now, clockOutLat: input.latitude, clockOutLng: input.longitude,
        clockOutAccuracy: accuracy, clockOutDistance: distance,
      })
      .where(eq(timePunches.id, punch.id))
      .run();

    const day = and(eq(attendance.workerId, workerId), eq(attendance.attendanceDate, punch.workDate));
    const existing = tx
      .select({ status: attendance.status, recordedBy: attendance.recordedBy })
      .from(attendance)
      .where(day)
      .get();
    const automatic = existing?.recordedBy === userId;
    const status = automatic && hours < FULL_DAY_MIN_HOURS ? "HALF_DAY" : existing?.status;
    if (existing) {
      // Marked Absent or Leave by a supervisor after the clock-in: keep it at 0 hours.
      const off = existing.status === "ABSENT" || existing.status === "LEAVE";
      tx.update(attendance)
        .set({ status, checkOut: time, ...(off ? {} : { hoursWorked: hours }) })
        .where(day)
        .run();
    }
    return { ok: true, distance, message: t.portal.outDone(time) };
  }, { behavior: "immediate" });
}
