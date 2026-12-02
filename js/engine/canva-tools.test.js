import test from "node:test";
import assert from "node:assert/strict";
import {
  buildCurvedTextSvgPath,
  buildImageFilterCss,
  detectAutoShapeFromStroke,
  extractNodeStyle,
  applyCopiedStyle,
  shuffleBrandPaletteOnDocument,
  tidyUpNodes
} from "./canva-tools.js";
import { createAaravMasalaChips } from "./demo-projects.js";

test("buildCurvedTextSvgPath produces straight path near 0 and arc path when curved", () => {
  assert.match(buildCurvedTextSvgPath(200, 0), /^M 0,20 L 200,20$/);
  assert.match(buildCurvedTextSvgPath(200, 60), /^M 0,\d+.* A /);
});

test("tidyUpNodes evenly distributes and aligns unlocked elements", () => {
  const nodes = [
    { id: "a", xMm: 10, yMm: 20, widthMm: 20, heightMm: 10, locked: false },
    { id: "b", xMm: 38, yMm: 34, widthMm: 20, heightMm: 10, locked: false },
    { id: "c", xMm: 90, yMm: 26, widthMm: 20, heightMm: 10, locked: false }
  ];
  const patches = tidyUpNodes(nodes);
  assert.equal(patches.length, 3);
  assert.equal(patches[0].xMm, 10);
  assert.equal(patches[1].xMm, 50);
  assert.equal(patches[2].xMm, 90);
  assert.equal(patches[0].yMm, patches[1].yMm);
  assert.equal(patches[1].yMm, patches[2].yMm);
});

test("extractNodeStyle and applyCopiedStyle transfer typography and effects cleanly", () => {
  const src = {
    type: "text",
    fontFamily: "Fraunces",
    fontSizePt: 18,
    fontWeight: "700",
    fontStyle: "italic",
    underline: true,
    uppercase: true,
    fill: "#EA580C",
    align: "center",
    lineHeight: 1.2,
    textEffect: "neon",
    effectColor: "#A855F7",
    curve: 45,
    opacity: 0.9
  };
  const dst = { type: "text", fontFamily: "Figtree", fontSizePt: 10, fill: "#000000", opacity: 1 };
  const copied = extractNodeStyle(src);
  applyCopiedStyle(dst, copied);
  assert.equal(dst.fontFamily, "Fraunces");
  assert.equal(dst.textEffect, "neon");
  assert.equal(dst.curve, 45);
});

test("detectAutoShapeFromStroke recognizes straight lines and closed circles", () => {
  const linePts = [10, 10, 20, 10.2, 30, 9.9, 40, 10.1, 50, 10];
  const lineHit = detectAutoShapeFromStroke(linePts);
  assert.equal(lineHit?.kind, "line");

  const circlePts = [];
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    circlePts.push(50 + Math.cos(a) * 18, 50 + Math.sin(a) * 18);
  }
  const circleHit = detectAutoShapeFromStroke(circlePts);
  assert.equal(circleHit?.kind, "circle");
});

test("shuffleBrandPaletteOnDocument cycles distinct color variants and buildImageFilterCss formats filters", () => {
  const doc = createAaravMasalaChips();
  const v0 = shuffleBrandPaletteOnDocument(doc, "terracotta-spice", 0);
  const v1 = shuffleBrandPaletteOnDocument(doc, "terracotta-spice", 1);
  assert.notEqual(v0.document.backgroundColor, v1.document.backgroundColor);
  assert.equal(buildImageFilterCss({ brightness: 100, contrast: 100, saturate: 100, grayscale: 0, sepia: 0 }), "none");
  assert.match(buildImageFilterCss({ brightness: 105, contrast: 118, saturate: 138 }), /brightness\(105%\)/);
});
