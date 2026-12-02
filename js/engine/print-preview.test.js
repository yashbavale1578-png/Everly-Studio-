import test from "node:test";
import assert from "node:assert/strict";
import {
  analyzeDocumentPrintPreview,
  computeFoldLines,
  rgbToCmyk,
  simulateCmykHex
} from "./print-preview.js";
import { createAaravMasalaChips } from "./demo-projects.js";
test("rgbToCmyk calculates CMYK percentages, TAC, and out-of-gamut flags accurately", () => {
  const black = rgbToCmyk(0, 0, 0);
  assert.equal(black.c, 0);
  assert.equal(black.m, 0);
  assert.equal(black.y, 0);
  assert.equal(black.k, 100);
  assert.equal(black.tac, 100);
  const white = rgbToCmyk(255, 255, 255);
  assert.equal(white.k, 0);
  assert.equal(white.tac, 0);
  const neonGreen = rgbToCmyk(0, 255, 10);
  assert.equal(neonGreen.outOfGamut, true);
});
test("simulateCmykHex returns valid soft-proofed 6-digit hex color", () => {
  const proofed = simulateCmykHex("#EA580C");
  assert.match(proofed, /^#[0-9A-F]{6}$/);
  assert.notEqual(proofed, "#EA580C");
});
test("analyzeDocumentPrintPreview computes 300 DPI dimensions, CMYK swatches, and 4 fold lines", () => {
  const doc = createAaravMasalaChips();
  const summary = analyzeDocumentPrintPreview(doc);
  assert.equal(summary.dpi, 300);
  assert.equal(summary.pixelRatio, 3.125);
  assert.equal(summary.trimWidthPx300, 1654);
  assert.equal(summary.trimHeightPx300, 2244);
  assert.ok(summary.bleedWidthPx300 > summary.trimWidthPx300);
  assert.ok(summary.swatches.length >= 4);
  assert.equal(summary.foldLines.length, 4);
  const folds = computeFoldLines(doc);
  assert.ok(folds.some((f) => f.orientation === "horizontal" && f.kind === "flap_fold"));
  assert.ok(folds.some((f) => f.orientation === "horizontal" && f.kind === "gusset_fold"));
  assert.ok(folds.filter((f) => f.orientation === "vertical").length === 2);
});
