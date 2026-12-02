import test from "node:test";
import assert from "node:assert/strict";
import {
  mmToPx,
  pxToMm,
  ptToMm,
  mmToPt,
  ptToXHeightMm,
  pdpAreaCm2,
  roundTo
} from "./units.js";
test("mmToPx and pxToMm invert cleanly at 96 and 300 DPI", () => {
  const px96 = mmToPx(25.4, 96);
  assert.equal(roundTo(px96, 4), 96);
  assert.equal(roundTo(pxToMm(px96, 96), 4), 25.4);
  const px300 = mmToPx(25.4, 300);
  assert.equal(roundTo(px300, 4), 300);
  assert.equal(roundTo(pxToMm(px300, 300), 4), 25.4);
});
test("ptToMm and mmToPt calibrate accurately", () => {
  assert.equal(roundTo(ptToMm(72), 2), 25.4);
  assert.equal(roundTo(mmToPt(2.5), 2), 7.09);
  assert.ok(ptToXHeightMm(6.5) > 1.2);
});
test("pdpAreaCm2 computes cm2 from millimeter dimensions", () => {
  assert.equal(pdpAreaCm2(140, 190), 266);
  assert.equal(pdpAreaCm2(100, 80), 80);
});
