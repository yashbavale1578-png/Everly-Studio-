import { BLEED_MM, mmToPx, roundTo } from "./units.js";
function normalizeHex(hex) {
  const clean = hex.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return "#" + clean.split("").map((c) => c + c).join("").toUpperCase();
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return "#" + clean.toUpperCase();
  }
  return null;
}
function hexToRgb(hex) {
  const norm = normalizeHex(hex);
  if (!norm) return null;
  const r = parseInt(norm.slice(1, 3), 16);
  const g = parseInt(norm.slice(3, 5), 16);
  const b = parseInt(norm.slice(5, 7), 16);
  return { r, g, b };
}
function rgbToCmyk(r, g, b) {
  const rn = Math.min(255, Math.max(0, r)) / 255;
  const gn = Math.min(255, Math.max(0, g)) / 255;
  const bn = Math.min(255, Math.max(0, b)) / 255;
  const kRaw = 1 - Math.max(rn, gn, bn);
  if (kRaw >= 0.999) {
    return { c: 0, m: 0, y: 0, k: 100, tac: 100, outOfGamut: false };
  }
  const cRaw = (1 - rn - kRaw) / (1 - kRaw);
  const mRaw = (1 - gn - kRaw) / (1 - kRaw);
  const yRaw = (1 - bn - kRaw) / (1 - kRaw);
  const c = Math.round(cRaw * 100);
  const m = Math.round(mRaw * 100);
  const y = Math.round(yRaw * 100);
  const k = Math.round(kRaw * 100);
  const tac = c + m + y + k;
  const maxChannel = Math.max(rn, gn, bn);
  const minChannel = Math.min(rn, gn, bn);
  const chroma = maxChannel - minChannel;
  const isHyperSaturated = chroma > 0.82 && (rn > 0.92 || gn > 0.88 || bn > 0.92);
  const outOfGamut = isHyperSaturated || tac > 300;
  return { c, m, y, k, tac, outOfGamut };
}
function simulateCmykHex(hex) {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  const cmyk = rgbToCmyk(rgb.r, rgb.g, rgb.b);
  const c = Math.min(0.96, cmyk.c / 100 * 0.94);
  const m = Math.min(0.95, cmyk.m / 100 * 0.93);
  const y = Math.min(0.95, cmyk.y / 100 * 0.94);
  const k = Math.min(0.94, cmyk.k / 100 * 0.92);
  const r = Math.round(250 * (1 - c) * (1 - k) + 8);
  const g = Math.round(248 * (1 - m) * (1 - k) + 8);
  const b = Math.round(244 * (1 - y) * (1 - k) + 9);
  const clamp = (n) => Math.min(255, Math.max(0, n)).toString(16).padStart(2, "0").toUpperCase();
  return `#${clamp(r)}${clamp(g)}${clamp(b)}`;
}
function computeFoldLines(doc) {
  const topFlapMm = roundTo(Math.max(10, doc.heightMm * 0.08), 1);
  const bottomGussetMm = roundTo(doc.heightMm - Math.max(12, doc.heightMm * 0.09), 1);
  const leftCreaseMm = roundTo(Math.max(8, doc.widthMm * 0.085), 1);
  const rightCreaseMm = roundTo(doc.widthMm - Math.max(8, doc.widthMm * 0.085), 1);
  const lines = [
    {
      id: "fold-top",
      label: doc.isBeverage ? `Top Gable Fold (${topFlapMm}mm)` : `Top Crimp Seal (${topFlapMm}mm)`,
      orientation: "horizontal",
      positionMm: topFlapMm,
      kind: "flap_fold"
    },
    {
      id: "fold-bottom",
      label: doc.isBeverage ? `Base Carton Score (${bottomGussetMm}mm)` : `Bottom Gusset Fold (${bottomGussetMm}mm)`,
      orientation: "horizontal",
      positionMm: bottomGussetMm,
      kind: "gusset_fold"
    },
    {
      id: "fold-left",
      label: `Left Side Crease (${leftCreaseMm}mm)`,
      orientation: "vertical",
      positionMm: leftCreaseMm,
      kind: "side_crease"
    },
    {
      id: "fold-right",
      label: `Right Side Crease (${rightCreaseMm}mm)`,
      orientation: "vertical",
      positionMm: rightCreaseMm,
      kind: "side_crease"
    }
  ];
  return lines;
}
function analyzeDocumentPrintPreview(doc) {
  const colorMap = /* @__PURE__ */ new Map();
  const registerColor = (hex, label) => {
    if (!hex || hex === "transparent") return;
    const norm = normalizeHex(hex);
    if (!norm) return;
    if (!colorMap.has(norm)) {
      colorMap.set(norm, label);
    }
  };
  registerColor(doc.backgroundColor, "Substrate Base");
  registerColor(doc.accentColor, "Brand Accent");
  for (const node of doc.nodes) {
    if (!node.visible) continue;
    if (node.type === "text") {
      registerColor(node.fill, node.name);
    } else if (node.type === "shape") {
      registerColor(node.fill, node.name);
      registerColor(node.stroke, `${node.name} Stroke`);
    } else if (node.type === "nutrition") {
      registerColor(node.accentColor, "Nutrition Header");
      registerColor(node.textColor, "Nutrition Text");
    } else if (node.type === "barcode") {
      registerColor(node.barColor, "Barcode Ink");
    }
  }
  const swatches = [];
  for (const [hex, label] of colorMap.entries()) {
    const rgb = hexToRgb(hex);
    if (!rgb) continue;
    const cmyk = rgbToCmyk(rgb.r, rgb.g, rgb.b);
    swatches.push({
      hex,
      cmykHex: simulateCmykHex(hex),
      c: cmyk.c,
      m: cmyk.m,
      y: cmyk.y,
      k: cmyk.k,
      tac: cmyk.tac,
      outOfGamut: cmyk.outOfGamut,
      label
    });
  }
  const peakTac = swatches.reduce((max, s) => Math.max(max, s.tac), 0);
  const outOfGamutCount = swatches.filter((s) => s.outOfGamut).length;
  const trimWidthPx300 = Math.round(mmToPx(doc.widthMm, 300));
  const trimHeightPx300 = Math.round(mmToPx(doc.heightMm, 300));
  const bleedWidthPx300 = Math.round(mmToPx(doc.widthMm + BLEED_MM * 2, 300));
  const bleedHeightPx300 = Math.round(mmToPx(doc.heightMm + BLEED_MM * 2, 300));
  return {
    dpi: 300,
    pixelRatio: roundTo(300 / 96, 4),
    trimWidthPx300,
    trimHeightPx300,
    bleedWidthPx300,
    bleedHeightPx300,
    colorProfile: "ISO Coated v2 (ECI) \xB7 CMYK",
    maxTacLimit: 300,
    peakTac,
    outOfGamutCount,
    swatches,
    foldLines: computeFoldLines(doc)
  };
}
export {
  analyzeDocumentPrintPreview,
  computeFoldLines,
  hexToRgb,
  normalizeHex,
  rgbToCmyk,
  simulateCmykHex
};
