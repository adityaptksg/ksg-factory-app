import assert from "node:assert/strict";
import { test } from "node:test";
import {
  addDays, eachDate, factoryTime, haversineMeters, hoursBetween, isLate,
} from "../lib/attendance-rules";
import { i18nFor } from "../lib/i18n";
import { leaveSchema, punchSchema } from "../lib/validation/portal";
import { factorySettingsSchema } from "../lib/validation/settings";

const { t: en, f } = i18nFor("en");
const { t: id, f: fId } = i18nFor("id");

test("haversine matches known distances", () => {
  assert.equal(haversineMeters(-6.2, 106.8, -6.2, 106.8), 0);
  // One degree of latitude is 111.195 km on the mean-radius sphere.
  assert.ok(Math.abs(haversineMeters(0, 0, 1, 0) - 111_195) < 1);
  // Jakarta to Bandung, about 116 km.
  const d = haversineMeters(-6.2088, 106.8456, -6.9175, 107.6191);
  assert.ok(d > 114_000 && d < 118_000, String(d));
  assert.ok(Math.abs(haversineMeters(0, 179.999, 0, -179.999) - 222.4) < 1, "across the date line");
});

test("late only after the grace period", () => {
  assert.equal(isLate("07:40", "08:00", 15), false);
  assert.equal(isLate("08:15", "08:00", 15), false);
  assert.equal(isLate("08:16", "08:00", 15), true);
});

test("factory time is Asia/Jakarta, 24-hour", () => {
  assert.equal(factoryTime(new Date("2026-12-23T01:05:00Z")), "08:05");
  assert.equal(factoryTime(new Date("2026-12-22T17:00:00Z")), "00:00");
});

test("hours, distances and dates", () => {
  assert.equal(hoursBetween(new Date(0), new Date(8.25 * 3_600_000)), 8.25);
  assert.equal(f.hours(8.25), "8 h 15 min");
  assert.equal(fId.hours(8.25), "8 jam 15 menit");
  assert.equal(f.hours(1.999), "2 h");
  assert.equal(f.distance(149.6), "150 m");
  assert.equal(f.distance(12_500), "12.5 km");
  assert.equal(fId.distance(12_500), "12,5 km");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.deepEqual(eachDate("2027-02-27", "2027-03-01"), ["2027-02-27", "2027-02-28", "2027-03-01"]);
});

test("a punch without real coordinates is refused, never read as 0,0", () => {
  for (const bad of [{}, { latitude: null, longitude: null }, { latitude: "", longitude: "" }, { latitude: 91, longitude: 0 }]) {
    for (const [t, message] of [[en, /location/i], [id, /Lokasi Anda diperlukan/]] as const) {
      const r = punchSchema(t).safeParse({ action: "in", ...bad });
      assert.equal(r.success, false);
      assert.match(r.error!.issues[0].message, message);
    }
  }
  assert.equal(punchSchema(en).safeParse({ action: "in", latitude: -6.2, longitude: 106.8, accuracy: 12 }).success, true);
});

test("leave dates are validated", () => {
  const schema = leaveSchema(en, "2026-12-23");
  const base = { leaveType: "SICK", startDate: "2026-12-24", endDate: "2026-12-25", reason: "Fever" };
  assert.equal(schema.safeParse(base).success, true);
  assert.equal(schema.safeParse({ ...base, endDate: "2026-12-23" }).success, false);
  assert.equal(schema.safeParse({ ...base, startDate: "2026-10-01", endDate: "2026-10-01" }).success, false);
  assert.equal(schema.safeParse({ ...base, endDate: "2027-12-25" }).success, false);
  assert.equal(schema.safeParse({ ...base, leaveType: "HOLIDAY" }).success, false);
  assert.equal(schema.safeParse({ ...base, startDate: "2026-02-31" }).success, false);
  assert.equal(schema.safeParse({ ...base, reason: "  " }).success, false);
});

test("factory settings reject blanks and bad ranges", () => {
  const base = { latitude: "-6.2", longitude: "106.8", radiusMeters: "150", shiftStart: "08:00", lateGraceMinutes: "15" };
  assert.equal(factorySettingsSchema(en).safeParse(base).success, true);
  for (const bad of [{ latitude: "" }, { latitude: "95" }, { radiusMeters: "5" }, { radiusMeters: "1.5" }, { shiftStart: "25:00" }, { lateGraceMinutes: "" }]) {
    assert.equal(factorySettingsSchema(en).safeParse({ ...base, ...bad }).success, false, JSON.stringify(bad));
  }
});
