import test from "node:test";
import assert from "node:assert/strict";
import {
  createAaravMasalaChips,
  createSunValleyOatMilk,
  createKuroMatchaLatte,
  simulateViolation
} from "../demo-projects.js";
import { validatePackageDocument } from "./validator.js";
import { autoFixDocument } from "./autofix.js";
import { localizeDocumentForCountry } from "./translator.js";
import { COUNTRY_LIST } from "./countries.js";
test("all 3 demo projects pass initial compliance with 100 score", () => {
  for (const doc of [
    createAaravMasalaChips(),
    createSunValleyOatMilk(),
    createKuroMatchaLatte()
  ]) {
    const report = validatePackageDocument(doc);
    assert.equal(report.score, 100, `${doc.name} failed with: ${report.violations.map((v) => v.title).join("; ")}`);
    assert.equal(report.violations.length, 0);
  }
});
test("simulateViolation triggers violations and autoFixDocument restores 100 compliance", () => {
  const clean = createAaravMasalaChips();
  const broken = simulateViolation(clean);
  const brokenReport = validatePackageDocument(broken);
  assert.ok(brokenReport.score < 100);
  assert.ok(brokenReport.violations.some((v) => v.category === "typography"));
  assert.ok(brokenReport.violations.some((v) => v.category === "symbols"));
  assert.ok(brokenReport.violations.some((v) => v.category === "safe_zone"));
  assert.ok(brokenReport.violations.some((v) => v.category === "allergens"));
  const fixed = autoFixDocument(broken);
  assert.ok(fixed.fixesApplied.length >= 3);
  const fixedReport = validatePackageDocument(fixed.document);
  assert.equal(fixedReport.score, 100, `Remaining violations: ${fixedReport.violations.map((v) => v.title).join("; ")}`);
});
test("autoFixDocument brings any country switch to 100 compliance across all 10 countries", () => {
  const base = createSunValleyOatMilk();
  for (const rule of COUNTRY_LIST) {
    const localized = localizeDocumentForCountry(base, rule.code);
    const fixed = autoFixDocument(localized);
    const report = validatePackageDocument(fixed.document);
    assert.equal(
      report.score,
      100,
      `Country ${rule.code} failed after autoFix: ${report.violations.map((v) => v.title).join("; ")}`
    );
  }
});
