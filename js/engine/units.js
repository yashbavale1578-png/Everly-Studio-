const SCREEN_PX_PER_MM = 96 / 25.4;
const PRINT_PX_PER_MM = 300 / 25.4;
const MM_PER_PT = 25.4 / 72;
const X_HEIGHT_RATIO = 0.55;
const BLEED_MM = 3;
const SAFE_MARGIN_MM = 4;
function mmToPx(mm, dpi = 96) {
  return mm * (dpi === 300 ? PRINT_PX_PER_MM : SCREEN_PX_PER_MM);
}
function pxToMm(px, dpi = 96) {
  return px / (dpi === 300 ? PRINT_PX_PER_MM : SCREEN_PX_PER_MM);
}
function ptToMm(pt) {
  return pt * MM_PER_PT;
}
function mmToPt(mm) {
  return mm / MM_PER_PT;
}
function ptToXHeightMm(pt) {
  return pt * MM_PER_PT * X_HEIGHT_RATIO;
}
function xHeightMmToPt(xMm) {
  return xMm / (MM_PER_PT * X_HEIGHT_RATIO);
}
function ptToCanvasPx(pt) {
  return mmToPx(ptToMm(pt), 96);
}
function pdpAreaCm2(widthMm, heightMm) {
  return widthMm * heightMm / 100;
}
function roundTo(value, decimals = 2) {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}
export {
  BLEED_MM,
  MM_PER_PT,
  PRINT_PX_PER_MM,
  SAFE_MARGIN_MM,
  SCREEN_PX_PER_MM,
  X_HEIGHT_RATIO,
  mmToPt,
  mmToPx,
  pdpAreaCm2,
  ptToCanvasPx,
  ptToMm,
  ptToXHeightMm,
  pxToMm,
  roundTo,
  xHeightMmToPt
};
