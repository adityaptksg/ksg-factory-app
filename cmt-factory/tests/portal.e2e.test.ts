/**
 * End-to-end check of the employee portal, timesheet, role lock and languages, over real HTTP against the
 * production build. Run `npm run build` first. Uses its own temporary database and port; the
 * factory's data is never opened.
 */
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import Database from "better-sqlite3";
import { hashPassword } from "better-auth/crypto";
import { addDays } from "../lib/attendance-rules";
import { prepareDatabase } from "../lib/db-maintenance";
import { i18nFor } from "../lib/i18n";
import { toDateInput } from "../lib/orders-labels";

const PORT = 3187;
const BASE = `http://localhost:${PORT}`;
const PASSWORD = "Test-password-1";
const FACTORY = { latitude: -6.2, longitude: 106.8 };
/** Degrees of latitude for a distance in metres north of the factory. */
const north = (m: number) => ({ latitude: FACTORY.latitude + m / 111_195, longitude: FACTORY.longitude, accuracy: 10 });
/** Values that must never reach an employee. */
const SECRETS = ["987654", "987,654", "987.654", "456789", "456,789", "456.789", "Secret Buyer", "PO-SECRET", "Other Worker"];

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cmt-e2e-"));
const today = toDateInput(new Date());
const cookies: Record<string, string> = {};
let server: ChildProcess;
let sql: Database.Database;
let log = "";

const w1 = randomUUID(), w2 = randomUUID(), w3 = randomUUID();
const get = <T>(q: string, ...a: unknown[]) => sql.prepare(q).get(...a) as T;
const run = (q: string, ...a: unknown[]) => sql.prepare(q).run(...a);

type Init = { method?: string; body?: unknown; headers?: Record<string, string> };
const as = (who: string | null, url: string, init: Init = {}) =>
  fetch(BASE + url, {
    method: init.method ?? "GET",
    redirect: "manual",
    headers: { Origin: BASE, "Content-Type": "application/json", ...(who ? { Cookie: cookies[who] } : {}), ...init.headers },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
const punch = async (who: string, action: "in" | "out", pos: object) => {
  const res = await as(who, "/api/my-portal/clock", { method: "POST", body: { action, ...pos } });
  return { status: res.status, body: await res.json() };
};
const setLocale = async (who: string, locale: "en" | "id") =>
  assert.equal((await as(who, "/api/locale", { method: "POST", body: { locale } })).status, 200);
/** Signs in, keeps the cookies and returns the raw Set-Cookie lines. */
const signIn = async (who: string, cookie = "") => {
  const res = await as(null, "/api/auth/sign-in/email", {
    method: "POST", body: { email: `${who}@test.local`, password: PASSWORD }, headers: cookie ? { Cookie: cookie } : {},
  });
  assert.equal(res.status, 200, `${who} sign-in: ${await res.clone().text()}`);
  const set = res.headers.getSetCookie();
  cookies[who] = set.filter((c) => !/Max-Age=0/i.test(c)).map((c) => c.split(";")[0]).join("; ");
  return set;
};
const attendanceOf = (worker: string, date = today) =>
  get<{ status: string; hours_worked: number; check_in: string | null } | undefined>(
    "SELECT status, hours_worked, check_in FROM attendance WHERE worker_id = ? AND attendance_date = ?", worker, date,
  );

before(async () => {
  assert.ok(fs.existsSync(".next/BUILD_ID"), "Run `npm run build` first.");
  const file = path.join(dir, "test.db");
  await prepareDatabase(file);
  sql = new Database(file);
  sql.pragma("foreign_keys = ON");
  sql.pragma("busy_timeout = 5000");

  for (const [id, code, name] of [[w1, "T-1", "Test Employee"], [w2, "T-2", "Other Worker"], [w3, "T-3", "Third Person"]]) {
    run("INSERT INTO workers (id, employee_code, name, wage_type, wage_rate, join_date) VALUES (?, ?, ?, 'DAILY', 987654, ?)", id, code, name, addDays(today, -60));
  }
  const hash = await hashPassword(PASSWORD);
  for (const [name, role, worker] of [
    ["owner", "OWNER", null], ["admin", "ADMIN", null], ["supervisor", "SUPERVISOR", null],
    ["employee", "EMPLOYEE", w1], ["third", "EMPLOYEE", w3], ["unlinked", "EMPLOYEE", null],
  ] as const) {
    const id = randomUUID(), now = Date.now();
    run("INSERT INTO user (id, name, email, email_verified, role, worker_id) VALUES (?, ?, ?, 0, ?, ?)", id, name, `${name}@test.local`, role, worker);
    run("INSERT INTO account (id, account_id, provider_id, user_id, password, created_at, updated_at) VALUES (?, ?, 'credential', ?, ?, ?, ?)", randomUUID(), id, id, hash, now, now);
  }
  // One order with a buyer and a CMT rate; output for two workers against an operation with target 448.
  run("INSERT INTO buyers (id, name) VALUES ('b', 'Secret Buyer')");
  run("INSERT INTO orders (id, buyer_id, po_number, quantity, cmt_rate, order_date, status) VALUES ('o', 'b', 'PO-SECRET', 1000, 456789, 0, 'STITCHING')");
  run("INSERT INTO line_balance_sheets (id, order_id, name) VALUES ('s', 'o', 'PO-SECRET')");
  run("INSERT INTO line_balance_operations (id, sheet_id, name, seconds_per_piece, worker_id) VALUES ('op', 's', 'Make Collar', 45, ?)", w1);
  const entry = "INSERT INTO production_entries (id, entry_date, order_id, operation_id, worker_id, qty_stitched, qty_rework) VALUES (?, ?, 'o', 'op', ?, ?, ?)";
  run(entry, "e1", today, w1, 224, 3);
  run(entry, "e2", today, w2, 7777, 0);
  run(entry, "e3", addDays(today, -7), w1, 100, 0);
  run(entry, "e4", addDays(today, -8), w1, 5555, 0);

  server = spawn(process.execPath, ["server.js"], {
    env: {
      ...process.env, NODE_ENV: "production", PORT: String(PORT), HOST: "127.0.0.1", DATABASE_PATH: file, BACKUP_DIR: dir,
      BETTER_AUTH_URL: BASE, BETTER_AUTH_SECRET: randomUUID() + randomUUID(), APP_URL: "", LAN_IP: "",
    },
    stdio: "pipe",
  });
  server.stdout!.on("data", (d) => (log += d));
  server.stderr!.on("data", (d) => (log += d));
  for (let i = 0; ; i++) {
    if (await fetch(`${BASE}/api/health`).then((r) => r.ok, () => false)) break;
    assert.ok(i < 100 && server.exitCode === null, `server did not start:\n${log}`);
    await new Promise((r) => setTimeout(r, 200));
  }
  for (const who of ["owner", "admin", "supervisor", "employee", "third", "unlinked"]) {
    await signIn(who);
  }
});

after(() => {
  server?.kill();
  sql?.close();
  try {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  } catch { /* Windows may still hold the file; it is in the temp folder. */ }
});

const MANAGEMENT = [
  "/dashboard", "/orders", "/orders/o/print", "/line-balance", "/line-balance?orderId=o", "/production", "/production/output",
  "/production/attendance", "/resources", "/resources/workers", "/resources/machines", "/resources/buyers",
  "/finance", "/finance/expenses", "/finance/payroll", "/finance/payroll/print", "/finance/billing",
  "/finance/billing/o/invoice", "/finance/profit", "/settings", "/timesheet", "/timesheet/leave",
];

test("employee: every management page is 403 and forwards to /my-portal, leaking nothing", async () => {
  for (const url of MANAGEMENT) {
    const res = await as("employee", url);
    const html = await res.text();
    assert.equal(res.status, 403, url);
    // The 403 screen is drawn in the browser; this flag makes it move on to /my-portal.
    assert.ok(/\\"employee\\":true/.test(html), `${url} does not forward`);
    for (const s of SECRETS) assert.ok(!html.includes(s), `${url} leaks ${s}`);
  }
});

test("employee: client-navigation requests that skip the layout leak nothing either", async () => {
  // Claims the (app) layout is already on screen, so Next renders only the page segment.
  for (const [url, segments] of [["/orders", ["orders"]], ["/resources/workers", ["resources", "workers"]], ["/timesheet", ["timesheet"]], ["/finance/payroll", ["finance", "payroll"]]] as const) {
    const leaf = segments.reduceRight<unknown>((child, s) => [s, { children: child }], ["__PAGE__", {}, null, "refetch"]);
    const tree = ["", { children: ["(app)", { children: leaf }] }, null, null, true];
    const headers = { RSC: "1", "Next-Router-State-Tree": encodeURIComponent(JSON.stringify(tree)) };
    // The same request works for the owner, so an empty answer for the employee is the guard at work.
    const allowed = await (await as("owner", url, { headers })).text();
    if (url === "/orders") assert.ok(allowed.includes("Secret Buyer"), "request shape no longer reaches the page");
    const text = await (await as("employee", url, { headers })).text();
    for (const s of SECRETS) assert.ok(!text.includes(s), `${url} leaks ${s}`);
  }
});

test("employee: every server action in the app answers 403 and changes nothing", async () => {
  const manifest = JSON.parse(fs.readFileSync(".next/server/server-reference-manifest.json", "utf8")) as {
    node: Record<string, { workers: Record<string, unknown> }>;
  };
  const ids = Object.entries(manifest.node);
  assert.ok(ids.length >= 30, `expected all actions in the manifest, got ${ids.length}`);
  const audits = get<{ n: number }>("SELECT COUNT(*) n FROM audit_logs").n;
  for (const [id, { workers }] of ids) {
    const page = Object.keys(workers)[0].replace(/^app/, "").replace(/\/\([^)]+\)/g, "").replace(/\/page$/, "").replace(/\[[^\]]+\]/g, "o");
    const res = await as("employee", page, { method: "POST", body: [], headers: { "Next-Action": id, "Content-Type": "text/plain;charset=UTF-8" } });
    assert.equal(res.status, 403, `${page} action ${id}`);
  }
  assert.equal(get<{ n: number }>("SELECT COUNT(*) n FROM audit_logs").n, audits);
});

test("role matrix for APIs, /timesheet and /my-portal", async () => {
  const status = async (who: string | null, url: string, init?: Init) => (await as(who, url, init)).status;
  for (const who of ["employee", "supervisor"]) {
    assert.equal(await status(who, "/api/timesheet"), 403);
    assert.equal(await status(who, "/api/timesheet/leave/x", { method: "PATCH", body: { decision: "APPROVED" } }), 403);
    assert.equal(await status(who, "/api/backup"), 403);
    assert.equal(await status(who, "/api/auth/admin/list-users"), 403);
    assert.equal(await status(who, "/api/auth/admin/create-user", { method: "POST", body: { email: "x@test.local", password: PASSWORD, name: "x", role: "OWNER" } }), 403);
    assert.equal(await status(who, "/timesheet"), 403);
    assert.equal(await status(who, "/timesheet/leave"), 403);
  }
  for (const who of ["owner", "admin"]) {
    assert.equal(await status(who, "/timesheet"), 200);
    assert.equal(await status(who, "/timesheet/leave"), 200);
    assert.equal(await status(who, "/api/timesheet"), 200);
  }
  for (const who of ["owner", "admin", "supervisor"]) {
    assert.equal(await status(who, "/my-portal"), 403);
    assert.equal(await status(who, "/api/my-portal"), 403);
    assert.equal((await punch(who, "in", FACTORY)).status, 403);
    for (const url of ["/dashboard", "/orders", "/line-balance", "/production/output", "/production/attendance", "/resources/workers"]) {
      assert.equal(await status(who, url), 200, `${who} ${url}`);
    }
    const ownerOnly = who === "owner" ? 200 : 403;
    for (const url of ["/finance/expenses", "/finance/payroll", "/finance/billing", "/finance/profit", "/settings"]) {
      assert.equal(await status(who, url), ownerOnly, `${who} ${url}`);
    }
  }

  // Existing print pages and the backup download still work.
  for (const url of ["/orders/o/print", "/line-balance?orderId=o", "/finance/payroll/print", "/finance/billing/o/invoice", "/api/backup"]) {
    assert.equal(await status("owner", url), 200, `owner ${url}`);
  }
  const floorCopy = await (await as("supervisor", "/orders/o/print")).text();
  assert.ok(floorCopy.includes("PO-SECRET"));
  for (const price of ["456789", "456,789", "456.789"]) assert.ok(!floorCopy.includes(price), "supervisor print copy has no pricing");

  assert.equal(await status(null, "/api/my-portal"), 401);
  assert.equal(await status(null, "/api/timesheet"), 401);
  assert.equal(await status(null, "/my-portal"), 307);
  assert.equal(await status("unlinked", "/api/my-portal"), 403);
  assert.equal(await status("unlinked", "/my-portal"), 200);
  assert.notEqual(await status(null, "/api/auth/sign-up/email", { method: "POST", body: { email: "a@b.co", password: PASSWORD, name: "a" } }), 200);
  // An employee may not give themselves another role or worker through the profile endpoint.
  await as("employee", "/api/auth/update-user", { method: "POST", body: { role: "OWNER", workerId: w2, worker_id: w2 } });
  assert.deepEqual(get("SELECT role, worker_id FROM user WHERE name = 'employee'"), { role: "EMPLOYEE", worker_id: w1 });

  assert.equal((await as("employee", "/")).headers.get("location"), "/my-portal");
  assert.equal((await as("supervisor", "/")).headers.get("location"), "/dashboard");
});

test("employee sees only their own output, without money, buyers or other workers", async () => {
  const data = await (await as("employee", "/api/my-portal")).json();
  assert.equal(data.output.length, 8, "today plus the last 7 days");
  assert.deepEqual(data.output[0], { date: today, good: 224, rework: 3, target: 448, pct: 50 });
  assert.equal(data.output[7].good, 100);
  const html = await (await as("employee", "/my-portal")).text();
  assert.match(html, /Make Collar/);
  for (const text of [JSON.stringify(data), html]) {
    for (const s of [...SECRETS, "7777", "7,777", "7.777", "5555", "5,555", "5.555", "wage", "cmtRate"]) assert.ok(!text.includes(s), `leaks ${s}`);
  }
});

test("clock-in and clock-out are checked against the factory on the server", async () => {
  let r = await punch("employee", "in", north(0));
  assert.deepEqual([r.status, r.body.code], [409, "NO_FACTORY_LOCATION"]);

  run("INSERT INTO factory_settings (id, latitude, longitude, radius_meters, shift_start, late_grace_minutes) VALUES ('factory', ?, ?, 150, '23:59', 0)", FACTORY.latitude, FACTORY.longitude);
  r = await punch("employee", "in", north(151));
  assert.deepEqual([r.status, r.body.code], [422, "OUTSIDE_RADIUS"]);
  assert.match(r.body.error, /Di luar area pabrik: Anda berjarak 151 m dari pabrik\. Absen masuk hanya bisa dalam jarak 150 m\./);
  await setLocale("employee", "en");
  r = await punch("employee", "in", north(151));
  assert.match(r.body.error, /You are 151 m from the factory\. Clock-in only works within 150 m\./);
  assert.equal((await punch("employee", "in", {})).status, 400, "location permission denied: no coordinates");
  assert.equal((await punch("employee", "in", { latitude: null, longitude: null })).status, 400);
  assert.equal((await punch("employee", "out", north(0))).body.code, "NOT_IN");
  assert.equal(attendanceOf(w1), undefined, "rejected punches record nothing");

  // Two at once: exactly one counts. A worker id in the body is ignored.
  const both = await Promise.all([1, 2].map(() => punch("employee", "in", { ...north(149), workerId: w2 })));
  assert.deepEqual(both.map((b) => b.status).sort(), [200, 409]);
  assert.equal(attendanceOf(w2), undefined);
  assert.equal(attendanceOf(w1)?.status, "PRESENT");
  const row = get<{ clock_in_distance: number; clock_in_lat: number }>("SELECT clock_in_distance, clock_in_lat FROM time_punches WHERE worker_id = ?", w1);
  assert.ok(Math.abs(row.clock_in_distance - 149) < 0.5);
  assert.equal(row.clock_in_lat, north(149).latitude);
  assert.equal((await (await as("employee", "/api/my-portal")).json()).clock.state, "IN");

  assert.equal((await punch("employee", "out", north(400))).body.code, "OUTSIDE_RADIUS");
  // Pretend the shift began 8 hours ago, then finish it.
  run("UPDATE time_punches SET clock_in_at = clock_in_at - 8 * 3600 WHERE worker_id = ?", w1);
  assert.equal((await punch("employee", "out", north(20))).status, 200);
  assert.deepEqual([attendanceOf(w1)?.status, attendanceOf(w1)?.hours_worked], ["PRESENT", 8]);
  assert.equal((await punch("employee", "in", north(0))).body.code, "ALREADY_DONE");
  assert.equal((await punch("employee", "out", north(0))).body.code, "ALREADY_DONE");
});

test("late arrival, short day, and a supervisor's Absent mark", async () => {
  run("UPDATE factory_settings SET shift_start = '00:00', late_grace_minutes = 0");
  run("INSERT INTO attendance (id, attendance_date, worker_id, status) VALUES ('a3', ?, ?, 'ABSENT')", today, w3);
  const inside = await punch("third", "in", north(5));
  assert.equal(inside.status, 200);
  // 00:00 itself is on time; any later minute is late.
  const expected = attendanceOf(w3)!.check_in === "00:00" ? "PRESENT" : "LATE";
  assert.equal(attendanceOf(w3)?.status, expected, "a verified arrival replaces Absent");
  assert.equal((await punch("third", "out", north(5))).status, 200);
  assert.equal(attendanceOf(w3)?.status, "HALF_DAY");
});

test("a status corrected by a supervisor survives the clock-out", async () => {
  run("DELETE FROM time_punches WHERE worker_id = ?", w3);
  run("DELETE FROM attendance WHERE worker_id = ?", w3);
  await punch("third", "in", north(5));
  run("UPDATE attendance SET status = 'PRESENT', recorded_by = (SELECT id FROM user WHERE name = 'supervisor') WHERE worker_id = ?", w3);
  await punch("third", "out", north(5));
  assert.equal(attendanceOf(w3)?.status, "PRESENT");
});

test("leave: apply, own list only, approve and reject, sync to attendance", async () => {
  const apply = (who: string, startDate: string, endDate: string) =>
    as(who, "/api/my-portal/leave", { method: "POST", body: { leaveType: "SICK", startDate, endDate, reason: "Fever at home", workerId: w2 } });
  // Today is already worked, so approving must keep it as worked.
  const first = await apply("employee", today, addDays(today, 2));
  assert.equal(first.status, 201);
  const { id } = await first.json();
  assert.equal((await apply("employee", addDays(today, 2), addDays(today, 3))).status, 409, "overlap");
  assert.equal((await apply("employee", addDays(today, 9), addDays(today, 8))).status, 400);
  const second = await (await apply("employee", addDays(today, 10), addDays(today, 10))).json();

  assert.equal((await (await as("employee", "/api/my-portal")).json()).leave.length, 2);
  assert.equal((await (await as("third", "/api/my-portal")).json()).leave.length, 0);

  const decide = (who: string, leaveId: string, decision: string, note = "") =>
    as(who, `/api/timesheet/leave/${leaveId}`, { method: "PATCH", body: { decision, note } });
  assert.equal((await decide("employee", id, "APPROVED")).status, 403);
  const approved = await decide("admin", id, "APPROVED", "Get well soon");
  assert.equal(approved.status, 200);
  assert.deepEqual((await approved.json()).keptDates, [today]);
  assert.equal((await decide("owner", id, "REJECTED")).status, 409, "already decided");
  assert.equal((await decide("owner", second.id, "REJECTED")).status, 200);
  assert.equal((await decide("owner", "missing", "APPROVED")).status, 404);

  assert.equal(attendanceOf(w1)?.status, "PRESENT");
  assert.equal(attendanceOf(w1, addDays(today, 1))?.status, "LEAVE");
  assert.equal(attendanceOf(w1, addDays(today, 2))?.status, "LEAVE");
  assert.equal(attendanceOf(w1, addDays(today, 10)), undefined, "rejected leave marks nothing");
  assert.match(await (await as("employee", "/my-portal")).text(), /Get well soon/);
});

test("timesheet rows: GPS distance, On Leave, and Absent only on days the factory was open", async () => {
  const open = addDays(today, -2);
  run("INSERT INTO attendance (id, attendance_date, worker_id, status, hours_worked) VALUES ('m1', ?, ?, 'PRESENT', 8)", open, w2);
  const q = `start=${addDays(today, -3)}&end=${addDays(today, 2)}`;
  const { rows } = await (await as("admin", `/api/timesheet?${q}`)).json();
  const row = (date: string, id: string) => rows.find((r: { date: string; workerId: string }) => r.date === date && r.workerId === id);
  assert.equal(row(today, w1).status, "PRESENT");
  assert.equal(row(today, w1).hours, 8);
  assert.ok(Math.abs(row(today, w1).gps.in - 149) < 0.5 && Math.abs(row(today, w1).gps.out - 20) < 0.5);
  assert.equal(row(addDays(today, 1), w1).status, "LEAVE");
  assert.equal(row(today, w2).status, "NOT_IN");
  assert.equal(row(open, w1).status, "ABSENT");
  assert.equal(row(open, w2).gps, null);
  assert.equal(row(addDays(today, -1), w1), undefined, "nobody worked: not an absence");
  const only = await (await as("admin", `/api/timesheet?${q}&workerId=${w2}`)).json();
  assert.ok(only.rows.length > 0 && only.rows.every((r: { workerId: string }) => r.workerId === w2));
  const html = await (await as("owner", `/timesheet?${q}`)).text();
  assert.match(html, /GPS Verified/);
  assert.match(html, /On Leave/);
  assert.ok(!html.includes("987654"));
});

const pageOf = async (who: string | null, url: string) => {
  const html = await (await as(who, url)).text();
  return { html, lang: /<html lang="(\w+)"/.exec(html)?.[1] };
};
const localeOf = (who: string) => get<{ l: string | null }>("SELECT preferred_locale l FROM user WHERE name = ?", who).l;

test("language: role defaults, switching both ways, and the choice survives a new sign-in", async () => {
  run("UPDATE user SET preferred_locale = NULL");
  for (const who of ["owner", "admin", "supervisor", "employee"]) {
    const url = who === "employee" ? "/my-portal" : "/dashboard";
    const expected = who === "owner" ? "en" : "id";
    const other = expected === "en" ? "id" : "en";
    const first = await pageOf(who, url);
    assert.equal(first.lang, expected, `${who} default`);
    assert.equal(localeOf(who), null, "a default is not stored as a choice");
    const session = cookies[who];
    for (const pick of [other, expected] as const) {
      await setLocale(who, pick);
      const page = await pageOf(who, url);
      assert.equal(page.lang, pick, `${who} switched to ${pick}`);
      const [mine, theirs] = pick === "en" ? [i18nFor("en").t, i18nFor("id").t] : [i18nFor("id").t, i18nFor("en").t];
      const heading = url === "/my-portal" ? (t: typeof mine) => t.portal.title : (t: typeof mine) => t.dashboard.todayOutput;
      assert.ok(page.html.includes(heading(mine)) && !page.html.includes(heading(theirs)), `${who} ${pick} texts`);
    }
    await setLocale(who, other);
    await signIn(who);
    assert.notEqual(cookies[who], session);
    assert.equal((await pageOf(who, url)).lang, other, `${who} keeps the choice after signing in again`);
  }
  assert.equal(localeOf("third"), null, "switching changes only the caller's own account");
});

test("language: sign-in page, shared devices and bad input", async () => {
  // The tests above used up the sign-in limit (10 per 10 seconds from one address).
  await new Promise((r) => setTimeout(r, 10_500));
  assert.equal((await pageOf(null, "/login")).lang, "id", "new device");
  const pick = await as(null, "/api/locale", { method: "POST", body: { locale: "en" } });
  assert.equal(pick.status, 200);
  const jar = pick.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  const login = await (await as(null, "/login", { headers: { Cookie: jar } })).text();
  assert.match(login, /<html lang="en"/);

  // Picked before signing in: saved on the account that signs in next.
  run("UPDATE user SET preferred_locale = NULL");
  const setCookie = await signIn("supervisor", jar);
  assert.equal(localeOf("supervisor"), "en");
  assert.ok(setCookie.some((c) => /^cmt_locale=en/.test(c)) && setCookie.some((c) => /^cmt_locale_pick=;/.test(c)), setCookie.join(" | "));

  // The previous person's device language neither shows nor sticks for the next one.
  const next = await signIn("employee", "cmt_locale=en");
  assert.ok(next.some((c) => /^cmt_locale=id/.test(c)), next.join(" | "));
  assert.equal(localeOf("employee"), null);
  assert.match(await (await as("employee", "/my-portal", { headers: { Cookie: `${cookies.employee}; cmt_locale=en` } })).text(), /<html lang="id"/);

  for (const body of [{ locale: "fr" }, {}, null]) {
    assert.equal((await as("employee", "/api/locale", { method: "POST", body })).status, 400);
  }
  await as("employee", "/api/locale", { method: "POST", body: { locale: "en", userId: "x", user: "third" } });
  assert.equal(localeOf("third"), null);
  // The account endpoints of Better Auth cannot touch it.
  await as("employee", "/api/auth/update-user", { method: "POST", body: { preferredLocale: "id", preferred_locale: "id" } });
  assert.equal(localeOf("employee"), "en");
});

test("language: every page and print renders in both, with nothing in the other language", async () => {
  // Texts that differ between the languages and are distinctive enough to search for.
  const flat = (node: unknown): string[] =>
    typeof node === "string" ? [node] : typeof node === "object" && node ? Object.values(node).flatMap(flat) : [];
  const en = flat(i18nFor("en").t), id = flat(i18nFor("id").t);
  const all = { en: new Set(en), id: new Set(id) };
  const only = {
    en: en.filter((s) => s.length > 9 && s.includes(" ") && ![...all.id].some((x) => x.includes(s))),
    id: id.filter((s) => s.length > 9 && s.includes(" ") && ![...all.en].some((x) => x.includes(s))),
  };
  assert.ok(only.en.length > 200 && only.id.length > 200);
  run("UPDATE user SET preferred_locale = NULL");
  for (const [who, urls] of [["owner", MANAGEMENT.filter((u) => !["/production", "/resources", "/finance"].includes(u))], ["employee", ["/my-portal"]]] as const) {
    for (const locale of ["id", "en"] as const) {
      await setLocale(who, locale);
      for (const url of urls) {
        const res = await as(who, url);
        assert.equal(res.status, 200, url);
        const text = (await res.text()).replace(/<script[\s\S]*?<\/script>/g, "").replace(/&#x27;/g, "'").replace(/&amp;/g, "&");
        assert.match(text, new RegExp(`<html lang="${locale}"`), url);
        const other = locale === "en" ? "id" : "en";
        // Whole words only, so a short text is not found inside a longer one.
        const wrong = only[other].filter((s) => new RegExp(`(?<![A-Za-z])${s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![A-Za-z])`).test(text));
        assert.deepEqual(wrong, [], `${url} in ${locale}`);
      }
    }
  }
});

test("language: supervisors print in Indonesian, without prices", async () => {
  run("UPDATE user SET preferred_locale = NULL");
  const id = i18nFor("id").t;
  const order = (await pageOf("supervisor", "/orders/o/print")).html;
  assert.ok(order.includes(id.orders.floorWorkOrder) && order.includes("Surat Perintah Kerja"));
  const chart = (await pageOf("supervisor", "/line-balance?orderId=o")).html;
  assert.ok(chart.includes(id.lineBalance.chart) && chart.includes("Make Collar"), "typed text stays as typed");
  for (const s of ["456789", "456,789", "456.789"]) assert.ok(!order.includes(s) && !chart.includes(s));
});

test("language: API and sign-in errors", async () => {
  run("UPDATE user SET preferred_locale = NULL");
  const error = async (who: string | null, url: string, init?: Init) => (await (await as(who, url, init)).json()).error;
  assert.equal(await error("supervisor", "/api/timesheet"), i18nFor("id").t.errors.forbidden);
  const signedOut = async (cookie: string) => (await as(null, "/api/backup", { headers: { Cookie: cookie } })).text();
  assert.equal(await signedOut("cmt_locale=en"), i18nFor("en").t.errors.signInAgain);
  assert.equal(await signedOut(""), i18nFor("id").t.errors.signInAgain);
  const leave = { method: "POST", body: { leaveType: "SICK", startDate: today, endDate: today, reason: "x" } };
  assert.equal(await error("third", "/api/my-portal/leave", leave), i18nFor("id").t.validation.shortReason);
  await setLocale("third", "en");
  assert.equal(await error("third", "/api/my-portal/leave", leave), i18nFor("en").t.validation.shortReason);
  // The sign-in page translates by code, so the lock must keep sending it with the minutes.
  let last: { code?: string; minutes?: number } = {};
  for (let i = 0; i < 12 && last.code !== "TOO_MANY_FAILED_ATTEMPTS"; i++) {
    last = await (await as(null, "/api/auth/sign-in/email", { method: "POST", body: { email: "admin@test.local", password: "wrong-password" } })).json();
  }
  assert.equal(last.code, "TOO_MANY_FAILED_ATTEMPTS");
  assert.ok(last.minutes! > 0);
});

test("the server logged no unexpected errors", () => {
  assert.doesNotMatch(log, /\[api\]|\[action\]|TypeError|SqliteError|⨯/);
});
