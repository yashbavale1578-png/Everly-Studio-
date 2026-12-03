import test from "node:test";
import assert from "node:assert/strict";
import { computeLabelSimulation } from "./simulationEngine.js";
import { COUNTRY_LIST } from "../engine/regulations/countries.js";

test("computeLabelSimulation calculates PDP area, statutory minimums, and 300/600 DPI pixels accurately", () => {
  const res = computeLabelSimulation({
    country: "IN_FSSAI",
    productName: "Aarav Masala Chips",
    widthMm: 140,
    heightMm: 190,
    dpi: 600,
    isVegetarian: true
  });

  assert.equal(res.areaCm2, 266);
  assert.equal(res.pxW, Math.round((140 / 25.4) * 600));
  assert.equal(res.pxH, Math.round((190 / 25.4) * 600));
  assert.equal(res.score, 100);
  assert.equal(res.badges[0].code, "VEG");
});

test("computeLabelSimulation reduces score when required blocks are turned off", () => {
  const res = computeLabelSimulation({
    country: "SG_SFA",
    productName: "Sparkling Yuzu",
    isBeverage: true,
    hasNetQty: false,
    hasNutrition: false
  });

  assert.ok(res.score < 100);
  assert.equal(res.badges[0].code, "NUTRI-GRADE");
  assert.equal(res.checks.find((c) => c.id === "net_qty").passed, false);
});

test("computeLabelSimulation runs cleanly across all 10 supported jurisdictions", () => {
  for (const c of COUNTRY_LIST) {
    const res = computeLabelSimulation({ country: c.code, widthMm: 120, heightMm: 170 });
    assert.equal(res.country, c.code);
    assert.ok(res.minNetMm > 0);
    assert.ok(res.badges.length >= 1);
  }
});
