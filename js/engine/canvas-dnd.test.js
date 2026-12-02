import test from "node:test";
import assert from "node:assert/strict";
import { clientPointToCanvasMm, createNodeFromDragPayload } from "./canvas-dnd.js";
import { BLEED_MM, mmToPx, SAFE_MARGIN_MM } from "./units.js";
test("clientPointToCanvasMm maps drop coordinates and clamps inside 4mm safe zone", () => {
  const stageRect = { left: 100, top: 50 };
  const centerStageX = 100 + mmToPx(BLEED_MM + 70);
  const centerStageY = 50 + mmToPx(BLEED_MM + 95);
  const pos = clientPointToCanvasMm({
    clientX: centerStageX,
    clientY: centerStageY,
    stageRect,
    zoom: 1,
    docWidthMm: 140,
    docHeightMm: 190,
    nodeWidthMm: 40,
    nodeHeightMm: 20
  });
  assert.equal(pos.xMm, 50);
  assert.equal(pos.yMm, 85);
  const clampedTopLeft = clientPointToCanvasMm({
    clientX: 100,
    clientY: 50,
    stageRect,
    zoom: 1,
    docWidthMm: 140,
    docHeightMm: 190,
    nodeWidthMm: 40,
    nodeHeightMm: 20
  });
  assert.equal(clampedTopLeft.xMm, SAFE_MARGIN_MM);
  assert.equal(clampedTopLeft.yMm, SAFE_MARGIN_MM);
});
test("createNodeFromDragPayload creates text and image nodes at dropped coordinates", () => {
  const stageRect = { left: 0, top: 0 };
  const textNode = createNodeFromDragPayload(
    {
      kind: "text",
      name: "Product Identity",
      text: "ORGANIC OAT BAR",
      role: "product_identity",
      fontSizePt: 14,
      bold: true
    },
    "PDP",
    120,
    170,
    {
      clientX: mmToPx(BLEED_MM + 60),
      clientY: mmToPx(BLEED_MM + 50),
      stageRect,
      zoom: 1
    },
    "test-1"
  );
  assert.equal(textNode.type, "text");
  assert.equal(textNode.id, "text-test-1");
  assert.equal(textNode.panel, "PDP");
  assert.ok(textNode.xMm >= SAFE_MARGIN_MM);
  assert.ok(textNode.yMm >= SAFE_MARGIN_MM);
  const imgNode = createNodeFromDragPayload(
    {
      kind: "image",
      name: "Masala Chips",
      src: "/assets/masala-chips.svg",
      widthMm: 60,
      heightMm: 45
    },
    "PDP",
    140,
    190,
    {
      clientX: mmToPx(BLEED_MM + 70),
      clientY: mmToPx(BLEED_MM + 95),
      stageRect,
      zoom: 1
    },
    "test-2"
  );
  assert.equal(imgNode.type, "image");
  assert.equal(imgNode.widthMm, 60);
  assert.equal(imgNode.heightMm, 45);
  assert.equal(imgNode.xMm, 40);
  assert.equal(imgNode.yMm, 72.5);
});
