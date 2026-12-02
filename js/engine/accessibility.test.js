import assert from "node:assert/strict";
import test from "node:test";
import { createAaravMasalaChips } from "./demo-projects.js";
import {
  DEFAULT_ACCESSIBILITY_PREFS,
  describeNodeForScreenReader,
  getUiFontScaleMeta,
  stepUiFontScale,
  UI_FONT_SCALE_OPTIONS
} from "./accessibility.js";
import { COUNTRY_RULES } from "./regulations/countries.js";
import { validatePackageDocument } from "./regulations/validator.js";
test("UI_FONT_SCALE_OPTIONS and stepUiFontScale step cleanly across all scales", () => {
  assert.equal(UI_FONT_SCALE_OPTIONS.length, 4);
  assert.equal(DEFAULT_ACCESSIBILITY_PREFS.uiFontScale, "default");
  assert.equal(getUiFontScaleMeta("large").percent, 115);
  assert.equal(getUiFontScaleMeta("xlarge").rootPx, 20.8);
  assert.equal(stepUiFontScale("default", "up"), "large");
  assert.equal(stepUiFontScale("large", "up"), "xlarge");
  assert.equal(stepUiFontScale("xlarge", "up"), "xlarge");
  assert.equal(stepUiFontScale("default", "down"), "compact");
  assert.equal(stepUiFontScale("compact", "down"), "compact");
});
test("describeNodeForScreenReader outputs detailed accessible readout with coordinates and content", () => {
  const doc = createAaravMasalaChips();
  const report = validatePackageDocument(doc);
  const rule = COUNTRY_RULES[doc.country];
  const brandNode = doc.nodes.find((n) => n.type === "text" && n.role === "brand");
  assert.ok(brandNode);
  const summary = describeNodeForScreenReader(brandNode, rule, report);
  assert.ok(summary.includes(brandNode.name));
  assert.ok(summary.includes("text element"));
  assert.ok(summary.includes("millimeters"));
  assert.ok(summary.includes("points"));
});
