import { BADGE_CATALOG } from "./regulations/symbols.js";
import { BLEED_MM, mmToPx, pxToMm, roundTo, SAFE_MARGIN_MM } from "./units.js";
const DND_MIME_TYPE = "application/x-everly-node";
function clientPointToCanvasMm(input) {
  const safeZoom = input.zoom > 0 ? input.zoom : 1;
  const stageXpx = (input.clientX - input.stageRect.left) / safeZoom;
  const stageYpx = (input.clientY - input.stageRect.top) / safeZoom;
  const trimXpx = stageXpx - mmToPx(BLEED_MM);
  const trimYpx = stageYpx - mmToPx(BLEED_MM);
  const rawXmm = pxToMm(trimXpx) - input.nodeWidthMm / 2;
  const rawYmm = pxToMm(trimYpx) - input.nodeHeightMm / 2;
  const minX = SAFE_MARGIN_MM;
  const minY = SAFE_MARGIN_MM;
  const maxX = Math.max(minX, input.docWidthMm - SAFE_MARGIN_MM - input.nodeWidthMm);
  const maxY = Math.max(minY, input.docHeightMm - SAFE_MARGIN_MM - input.nodeHeightMm);
  return {
    xMm: roundTo(Math.min(Math.max(rawXmm, minX), maxX), 1),
    yMm: roundTo(Math.min(Math.max(rawYmm, minY), maxY), 1)
  };
}
function createNodeFromDragPayload(payload, panel, docWidthMm, docHeightMm, dropPoint, idSuffix = `${Date.now()}`) {
  if (payload.kind === "text") {
    const widthMm2 = Math.min(76, docWidthMm - SAFE_MARGIN_MM * 2 - 6);
    const heightMm2 = 14;
    const pos2 = dropPoint ? clientPointToCanvasMm({
      ...dropPoint,
      docWidthMm,
      docHeightMm,
      nodeWidthMm: widthMm2,
      nodeHeightMm: heightMm2
    }) : { xMm: SAFE_MARGIN_MM + 6, yMm: SAFE_MARGIN_MM + 10 };
    const node = {
      id: `text-${idSuffix}`,
      type: "text",
      panel,
      name: payload.name,
      text: payload.text,
      fontFamily: "Just Another Hand",
      fontSizePt: payload.fontSizePt,
      fontWeight: payload.bold ? "700" : "400",
      fill: payload.fill || "#0F172A",
      align: "left",
      role: payload.role,
      lineHeight: 1.3,
      xMm: pos2.xMm,
      yMm: pos2.yMm,
      widthMm: widthMm2,
      heightMm: heightMm2,
      rotation: 0,
      locked: false,
      visible: true,
      opacity: 1
    };
    return node;
  }
  if (payload.kind === "image") {
    const widthMm2 = payload.widthMm ?? 72;
    const heightMm2 = payload.heightMm ?? 54;
    const pos2 = dropPoint ? clientPointToCanvasMm({
      ...dropPoint,
      docWidthMm,
      docHeightMm,
      nodeWidthMm: widthMm2,
      nodeHeightMm: heightMm2
    }) : { xMm: SAFE_MARGIN_MM + 12, yMm: SAFE_MARGIN_MM + 24 };
    const node = {
      id: `img-${idSuffix}`,
      type: "image",
      panel,
      name: payload.name,
      src: payload.src,
      xMm: pos2.xMm,
      yMm: pos2.yMm,
      widthMm: widthMm2,
      heightMm: heightMm2,
      rotation: 0,
      locked: false,
      visible: true,
      opacity: 1
    };
    return node;
  }
  if (payload.kind === "badge") {
    const meta = BADGE_CATALOG[payload.badgeKind];
    const widthMm2 = meta.defaultWidthMm;
    const heightMm2 = meta.defaultHeightMm;
    const pos2 = dropPoint ? clientPointToCanvasMm({
      ...dropPoint,
      docWidthMm,
      docHeightMm,
      nodeWidthMm: widthMm2,
      nodeHeightMm: heightMm2
    }) : { xMm: SAFE_MARGIN_MM + 4, yMm: SAFE_MARGIN_MM + 4 };
    return {
      id: `badge-${payload.badgeKind.toLowerCase()}-${idSuffix}`,
      type: "badge",
      panel: "PDP",
      name: meta.label,
      badgeKind: payload.badgeKind,
      xMm: pos2.xMm,
      yMm: pos2.yMm,
      widthMm: widthMm2,
      heightMm: heightMm2,
      rotation: 0,
      locked: false,
      visible: true,
      opacity: 1,
      licenseNumber: payload.badgeKind === "IN_FSSAI_LOGO" ? "10021022000148" : void 0
    };
  }
  const widthMm = payload.shapeKind === "circle" ? 28 : 64;
  const heightMm = payload.shapeKind === "circle" ? 28 : payload.shapeKind === "pill" ? 14 : 36;
  const pos = dropPoint ? clientPointToCanvasMm({
    ...dropPoint,
    docWidthMm,
    docHeightMm,
    nodeWidthMm: widthMm,
    nodeHeightMm: heightMm
  }) : { xMm: SAFE_MARGIN_MM + 6, yMm: SAFE_MARGIN_MM + 12 };
  const shapeNode = {
    id: `shape-${idSuffix}`,
    type: "shape",
    panel,
    name: payload.shapeKind === "circle" ? "Accent Circle" : payload.shapeKind === "pill" ? "Banner Ribbon" : "Panel Card",
    shapeKind: payload.shapeKind,
    xMm: pos.xMm,
    yMm: pos.yMm,
    widthMm,
    heightMm,
    rotation: 0,
    locked: false,
    visible: true,
    opacity: 1,
    fill: payload.fill,
    stroke: "transparent",
    strokeWidthMm: 0,
    cornerRadiusMm: 4
  };
  return shapeNode;
}
export {
  DND_MIME_TYPE,
  clientPointToCanvasMm,
  createNodeFromDragPayload
};
