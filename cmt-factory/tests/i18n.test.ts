import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import ts from "typescript";
import { i18nFor } from "../lib/i18n";
import { effectiveLocale } from "../lib/i18n/config";
import { orderSchema } from "../lib/validation/orders";
import { createUserSchema } from "../lib/validation/settings";

const { t: en, f: fEn } = i18nFor("en");
const { t: id, f: fId } = i18nFor("id");

/** Every text with its path; functions are called with sample values. */
function texts(node: unknown, at = ""): [string, string][] {
  if (typeof node === "string") return [[at, node]];
  if (typeof node === "function") {
    const sample = { late: 1, halfDay: 2, absent: 3, leave: 4, unmarked: 5 };
    const args = at === "dashboard.attendanceDetail" ? [sample] : ["7", "8", "9"];
    return [[at, String((node as (...a: unknown[]) => string)(...args))]];
  }
  return Object.entries(node as object).flatMap(([k, v]) => texts(v, at ? `${at}.${k}` : k));
}

test("both languages have the same texts, none empty or broken", () => {
  const a = texts(en), b = texts(id);
  assert.ok(a.length > 500, String(a.length));
  assert.deepEqual(b.map(([k]) => k), a.map(([k]) => k));
  for (const [k, v] of [...a, ...b]) {
    assert.ok(v.trim() !== "", `${k} is empty`);
    assert.doesNotMatch(v, /undefined|\[object|NaN/, k);
  }
});

test("role decides the language only until the user picks one", () => {
  assert.equal(effectiveLocale(null, "OWNER"), "en");
  for (const role of ["ADMIN", "SUPERVISOR", "EMPLOYEE"]) assert.equal(effectiveLocale(null, role), "id", role);
  assert.equal(effectiveLocale("id", "OWNER"), "id");
  assert.equal(effectiveLocale("en", "EMPLOYEE"), "en");
});

test("numbers, money and dates follow the language", () => {
  assert.equal(fEn.number(1234.5), "1,234.5");
  assert.equal(fId.number(1234.5), "1.234,5");
  assert.match(fEn.idr(1500000), /1,500,000/);
  assert.match(fId.idr(1500000), /1\.500\.000/);
  assert.match(fId.businessDate("2026-08-03"), /Agu/);
});

test("validation errors follow the language", () => {
  const first = (r: { error?: { issues: { message: string }[] } }) => r.error!.issues[0].message;
  const badUser = { name: "Ani", email: "x", password: "Long-enough-1", role: "ADMIN" };
  assert.equal(first(createUserSchema(en).safeParse(badUser)), en.validation.email);
  assert.equal(first(createUserSchema(id).safeParse(badUser)), id.validation.email);
  assert.notEqual(en.validation.email, id.validation.email);
  assert.match(first(orderSchema(id).safeParse({})), /wajib diisi/);
});

/** Brand names, the unit "pcs", sample codes (SN-02) and e-mail addresses read the same in both languages. */
const SAME_IN_BOTH = /^(KSG|PT KSG|pcs|\(PO:|\)|[A-Z]+(-\d+)+|[a-z]+@cmt\.local( \/ \S+)?)$/;
const TEXT_ATTRIBUTES = new Set(["aria-label", "title", "placeholder", "alt", "label", "hint", "description", "subtitle"]);

test("pages and components contain no hard-coded visible text", () => {
  const found: string[] = [];
  const check = (file: string) => {
    const src = ts.createSourceFile(file, fs.readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const report = (n: ts.Node, text: string) => {
      const s = text.replace(/\s+/g, " ").trim();
      if (/[A-Za-z]{2}/.test(s) && !SAME_IN_BOTH.test(s)) found.push(`${file}:${src.getLineAndCharacterOfPosition(n.getStart()).line + 1} ${s}`);
    };
    const visit = (n: ts.Node): void => {
      if (ts.isJsxText(n)) report(n, n.text);
      if (ts.isJsxAttribute(n) && TEXT_ATTRIBUTES.has(n.name.getText()) && n.initializer && ts.isStringLiteral(n.initializer)) report(n, n.initializer.text);
      // Sentences anywhere else, such as toast("…") or cond ? "…" : "…".
      if (ts.isStringLiteralLike(n) && !ts.isJsxAttribute(n.parent) && !ts.isImportDeclaration(n.parent) && /^[A-Z][a-z]+ [a-z]+/.test(n.text)) report(n, n.text);
      ts.forEachChild(n, visit);
    };
    visit(src);
  };
  const walk = (dir: string) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (p.endsWith(".tsx")) check(p);
    }
  };
  walk("app");
  walk("components");
  // The switch names each language in that language; the service worker message is a console log.
  const allowed = /locale-switch\.tsx|service-worker-register\.tsx/;
  assert.deepEqual(found.filter((x) => !allowed.test(x)), []);
});
