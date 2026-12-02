import { BRAND_COLOR_PALETTES } from "./typography.js";
import { roundTo } from "./units.js";

export const TEXT_EFFECTS = [
  { id: "none", label: "None" },
  { id: "shadow", label: "Shadow" },
  { id: "lift", label: "Lift" },
  { id: "outline", label: "Outline" },
  { id: "hollow", label: "Hollow" },
  { id: "neon", label: "Neon" },
  { id: "pill", label: "Pill BG" }
];

export const PHOTO_FRAMES = [
  { id: "none", label: "None", icon: "▭" },
  { id: "rounded", label: "Rounded", icon: "▢" },
  { id: "circle", label: "Circle", icon: "●" },
  { id: "arch", label: "Arch", icon: "⌓" },
  { id: "pill", label: "Pill", icon: "⬭" },
  { id: "hexagon", label: "Hexagon", icon: "⬡" },
  { id: "star", label: "Star", icon: "★" }
];

export const PHOTO_FILTER_PRESETS = [
  { id: "none", label: "Original", brightness: 100, contrast: 100, saturate: 100, grayscale: 0, sepia: 0 },
  { id: "vivid", label: "Vivid", brightness: 105, contrast: 118, saturate: 138, grayscale: 0, sepia: 0 },
  { id: "warm", label: "Warm", brightness: 104, contrast: 106, saturate: 115, grayscale: 0, sepia: 28 },
  { id: "crisp", label: "Crisp B&W", brightness: 104, contrast: 128, saturate: 0, grayscale: 100, sepia: 0 },
  { id: "matte", label: "Editorial", brightness: 98, contrast: 92, saturate: 82, grayscale: 0, sepia: 12 }
];

export function buildCurvedTextSvgPath(widthPx, curveStrength) {
  const w = Math.max(40, widthPx);
  const strength = Math.max(-100, Math.min(100, Number(curveStrength) || 0));
  if (Math.abs(strength) < 2) {
    return `M 0,20 L ${w},20`;
  }
  const sagitta = (Math.abs(strength) / 100) * (w * 0.48);
  const radius = (w * w) / (8 * sagitta) + sagitta / 2;
  const sweep = strength > 0 ? 1 : 0;
  const startY = strength > 0 ? Math.min(w * 0.45, sagitta + 16) : 16;
  return `M 0,${roundTo(startY, 1)} A ${roundTo(radius, 1)},${roundTo(radius, 1)} 0 0,${sweep} ${roundTo(w, 1)},${roundTo(startY, 1)}`;
}

export function getFrameClipFunc(frameKind, w, h) {
  if (!frameKind || frameKind === "none") return undefined;
  return (ctx) => {
    ctx.beginPath();
    if (frameKind === "circle") {
      ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
    } else if (frameKind === "rounded") {
      const r = Math.min(w, h) * 0.16;
      ctx.roundRect(0, 0, w, h, r);
    } else if (frameKind === "pill") {
      const r = Math.min(w, h) / 2;
      ctx.roundRect(0, 0, w, h, r);
    } else if (frameKind === "arch") {
      const r = w / 2;
      const archTop = Math.min(r, h * 0.6);
      ctx.moveTo(0, h);
      ctx.lineTo(0, archTop);
      ctx.ellipse(w / 2, archTop, w / 2, archTop, 0, Math.PI, 0, false);
      ctx.lineTo(w, h);
      ctx.closePath();
    } else if (frameKind === "hexagon") {
      const cx = w / 2;
      const cy = h / 2;
      const rx = w / 2;
      const ry = h / 2;
      for (let i = 0; i < 6; i++) {
        const angle = (Math.PI / 3) * i - Math.PI / 2;
        const px = cx + rx * Math.cos(angle);
        const py = cy + ry * Math.sin(angle);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    } else if (frameKind === "star") {
      const cx = w / 2;
      const cy = h / 2;
      const outerR = Math.min(w, h) / 2;
      const innerR = outerR * 0.45;
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? outerR : innerR;
        const angle = (Math.PI / 5) * i - Math.PI / 2;
        const px = cx + r * Math.cos(angle);
        const py = cy + r * Math.sin(angle);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    } else {
      ctx.rect(0, 0, w, h);
    }
    ctx.closePath();
  };
}

export function buildImageFilterCss(filterObj) {
  if (!filterObj) return "none";
  const b = filterObj.brightness ?? 100;
  const c = filterObj.contrast ?? 100;
  const s = filterObj.saturate ?? 100;
  const g = filterObj.grayscale ?? 0;
  const sep = filterObj.sepia ?? 0;
  if (b === 100 && c === 100 && s === 100 && g === 0 && sep === 0) return "none";
  return `brightness(${b}%) contrast(${c}%) saturate(${s}%) grayscale(${g}%) sepia(${sep}%)`;
}

export function tidyUpNodes(nodes) {
  const unlocked = nodes.filter((n) => !n.locked);
  if (unlocked.length < 2) return [];

  const xs = unlocked.map((n) => n.xMm + n.widthMm / 2);
  const ys = unlocked.map((n) => n.yMm + n.heightMm / 2);
  const spanX = Math.max(...xs) - Math.min(...xs);
  const spanY = Math.max(...ys) - Math.min(...ys);
  const horizontal = spanX >= spanY;

  if (horizontal) {
    const sorted = [...unlocked].sort((a, b) => a.xMm - b.xMm);
    const avgCenterY = sorted.reduce((acc, n) => acc + n.yMm + n.heightMm / 2, 0) / sorted.length;
    const minLeft = sorted[0].xMm;
    const maxRight = Math.max(...sorted.map((n) => n.xMm + n.widthMm));
    const totalWidths = sorted.reduce((acc, n) => acc + n.widthMm, 0);
    const gap = sorted.length > 1 ? Math.max(2, (maxRight - minLeft - totalWidths) / (sorted.length - 1)) : 0;

    let cursorX = minLeft;
    return sorted.map((n) => {
      const patch = {
        id: n.id,
        xMm: roundTo(cursorX, 1),
        yMm: roundTo(avgCenterY - n.heightMm / 2, 1)
      };
      cursorX += n.widthMm + gap;
      return patch;
    });
  }

  const sorted = [...unlocked].sort((a, b) => a.yMm - b.yMm);
  const avgCenterX = sorted.reduce((acc, n) => acc + n.xMm + n.widthMm / 2, 0) / sorted.length;
  const minTop = sorted[0].yMm;
  const maxBottom = Math.max(...sorted.map((n) => n.yMm + n.heightMm));
  const totalHeights = sorted.reduce((acc, n) => acc + n.heightMm, 0);
  const gap = sorted.length > 1 ? Math.max(2, (maxBottom - minTop - totalHeights) / (sorted.length - 1)) : 0;

  let cursorY = minTop;
  return sorted.map((n) => {
    const patch = {
      id: n.id,
      xMm: roundTo(avgCenterX - n.widthMm / 2, 1),
      yMm: roundTo(cursorY, 1)
    };
    cursorY += n.heightMm + gap;
    return patch;
  });
}

export function shuffleBrandPaletteOnDocument(doc, paletteId, variantIndex = 0) {
  const palette = BRAND_COLOR_PALETTES.find((p) => p.id === paletteId) || BRAND_COLOR_PALETTES[0];
  const variants = [
    { bg: palette.background, accent: palette.accent, primaryText: palette.primaryText, secondaryText: palette.secondaryText, card: palette.badgeFill },
    { bg: palette.accent, accent: palette.background, primaryText: palette.background, secondaryText: palette.badgeFill, card: palette.primaryText },
    { bg: palette.badgeFill, accent: palette.primaryText, primaryText: palette.primaryText, secondaryText: palette.secondaryText, card: palette.background },
    { bg: palette.primaryText, accent: palette.accent, primaryText: palette.background, secondaryText: palette.badgeFill, card: palette.secondaryText }
  ];
  const v = variants[Math.abs(variantIndex) % variants.length];
  const cloned = JSON.parse(JSON.stringify(doc));
  cloned.backgroundColor = v.bg;
  cloned.accentColor = v.accent;

  for (const node of cloned.nodes) {
    if (node.type === "text") {
      node.fill = (node.role === "brand" || node.role === "product_identity") ? v.primaryText : v.secondaryText;
    } else if (node.type === "shape") {
      const isFullBg = node.xMm <= 1 && node.yMm <= 1 && node.widthMm >= cloned.widthMm - 2;
      if (isFullBg) node.fill = v.bg;
      else if (node.shapeKind === "pill" || node.shapeKind === "star" || node.shapeKind === "hexagon") node.fill = v.accent;
      else node.fill = v.card;
    } else if (node.type === "nutrition") {
      node.accentColor = v.accent;
    }
  }
  cloned.updatedAt = new Date().toISOString();
  return { document: cloned, palette, variantIndex: Math.abs(variantIndex) % variants.length };
}

export function extractNodeStyle(node) {
  if (!node) return null;
  if (node.type === "text") {
    return {
      sourceType: "text",
      fontFamily: node.fontFamily,
      fontSizePt: node.fontSizePt,
      fontWeight: node.fontWeight,
      fontStyle: node.fontStyle || "normal",
      underline: Boolean(node.underline),
      uppercase: Boolean(node.uppercase),
      fill: node.fill,
      align: node.align,
      lineHeight: node.lineHeight,
      textEffect: node.textEffect || (node.shadowEnabled ? "shadow" : "none"),
      effectColor: node.effectColor || "#000000",
      curve: node.curve || 0,
      opacity: node.opacity ?? 1
    };
  }
  if (node.type === "shape") {
    return {
      sourceType: "shape",
      fill: node.fill,
      stroke: node.stroke,
      strokeWidthMm: node.strokeWidthMm,
      cornerRadiusMm: node.cornerRadiusMm,
      opacity: node.opacity ?? 1
    };
  }
  if (node.type === "image") {
    return {
      sourceType: "image",
      frameKind: node.frameKind || "none",
      photoFilter: node.photoFilter ? { ...node.photoFilter } : null,
      opacity: node.opacity ?? 1
    };
  }
  return { sourceType: node.type, opacity: node.opacity ?? 1 };
}

export function applyCopiedStyle(target, copied) {
  if (!target || !copied) return false;
  target.opacity = copied.opacity ?? target.opacity;
  if (target.type === "text" && copied.sourceType === "text") {
    target.fontFamily = copied.fontFamily;
    target.fontSizePt = copied.fontSizePt;
    target.fontWeight = copied.fontWeight;
    target.fontStyle = copied.fontStyle;
    target.underline = copied.underline;
    target.uppercase = copied.uppercase;
    target.fill = copied.fill;
    target.align = copied.align;
    target.lineHeight = copied.lineHeight;
    target.textEffect = copied.textEffect;
    target.effectColor = copied.effectColor;
    target.curve = copied.curve;
    target.shadowEnabled = copied.textEffect === "shadow" || copied.textEffect === "lift";
    return true;
  }
  if (target.type === "shape" && copied.sourceType === "shape") {
    target.fill = copied.fill;
    target.stroke = copied.stroke;
    target.strokeWidthMm = copied.strokeWidthMm;
    if (copied.cornerRadiusMm !== undefined) target.cornerRadiusMm = copied.cornerRadiusMm;
    return true;
  }
  if (target.type === "image" && copied.sourceType === "image") {
    target.frameKind = copied.frameKind;
    target.photoFilter = copied.photoFilter ? { ...copied.photoFilter } : null;
    return true;
  }
  return true;
}

export function detectAutoShapeFromStroke(pointsMm) {
  if (!Array.isArray(pointsMm) || pointsMm.length < 6) return null;
  const xs = [];
  const ys = [];
  for (let i = 0; i < pointsMm.length; i += 2) {
    xs.push(pointsMm[i]);
    ys.push(pointsMm[i + 1]);
  }
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const w = maxX - minX;
  const h = maxY - minY;
  if (w < 4 && h < 4) return null;

  const startX = xs[0];
  const startY = ys[0];
  const endX = xs[xs.length - 1];
  const endY = ys[ys.length - 1];
  const diag = Math.hypot(w, h);
  const startEndDist = Math.hypot(endX - startX, endY - startY);

  // Straight line detection: max perpendicular distance from start->end segment is tiny
  if (startEndDist > 8) {
    let maxDev = 0;
    for (let i = 0; i < xs.length; i++) {
      const num = Math.abs((endY - startY) * xs[i] - (endX - startX) * ys[i] + endX * startY - endY * startX);
      const dev = num / startEndDist;
      if (dev > maxDev) maxDev = dev;
    }
    if (maxDev < Math.max(2.2, startEndDist * 0.08)) {
      const angle = (Math.atan2(endY - startY, endX - startX) * 180) / Math.PI;
      return {
        kind: "line",
        xMm: roundTo(startX, 1),
        yMm: roundTo(startY, 1),
        widthMm: roundTo(startEndDist, 1),
        heightMm: 1.5,
        rotation: roundTo(angle, 1)
      };
    }
  }

  // Closed shape detection: ends near start
  if (diag > 12 && startEndDist < diag * 0.32 && w > 8 && h > 8) {
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const rx = w / 2;
    const ry = h / 2;
    let errSum = 0;
    for (let i = 0; i < xs.length; i++) {
      const norm = Math.hypot((xs[i] - cx) / rx, (ys[i] - cy) / ry);
      errSum += Math.abs(norm - 1);
    }
    const meanEllipseErr = errSum / xs.length;
    if (meanEllipseErr < 0.22) {
      return {
        kind: "circle",
        xMm: roundTo(minX, 1),
        yMm: roundTo(minY, 1),
        widthMm: roundTo(w, 1),
        heightMm: roundTo(h, 1),
        rotation: 0
      };
    }
    return {
      kind: "rect",
      xMm: roundTo(minX, 1),
      yMm: roundTo(minY, 1),
      widthMm: roundTo(w, 1),
      heightMm: roundTo(h, 1),
      rotation: 0
    };
  }

  return null;
}
