import { COUNTRY_LIST, COUNTRY_RULES } from "../engine/regulations/countries.js";
import { BADGE_CATALOG, getBadgeSvgDataUrl } from "../engine/regulations/symbols.js";
import { validatePackageDocument } from "../engine/regulations/validator.js";
import {
  BRAND_COLOR_PALETTES,
  PACKAGING_FONTS,
  TYPOGRAPHY_PAIRINGS,
  computeAlignedPositionMm,
  computeFitZoom
} from "../engine/typography.js";
import { BLEED_MM, SAFE_MARGIN_MM, mmToPx, pdpAreaCm2, pxToMm, roundTo } from "../engine/units.js";
import { analyzeDocumentPrintPreview, simulateCmykHex } from "../engine/print-preview.js";
import { DND_MIME_TYPE, clientPointToCanvasMm } from "../engine/canvas-dnd.js";
import { validateImportedProjectJson, validateUploadedImageFile } from "../engine/security.js";
import {
  PHOTO_FILTER_PRESETS,
  PHOTO_FRAMES,
  TEXT_EFFECTS,
  buildCurvedTextSvgPath,
  buildImageFilterCss,
  detectAutoShapeFromStroke,
  getFrameClipFunc
} from "../engine/canva-tools.js";
import { store } from "../state.js";

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getSafeDocName(doc) {
  if (!doc) return "Untitled Package";
  if (typeof doc.name === "string" && doc.name.trim() && doc.name !== "[object Object]") {
    return doc.name.trim();
  }
  if (doc.name && typeof doc.name === "object" && typeof doc.name.name === "string") {
    return doc.name.name;
  }
  return "New Packaging Label";
}

function makeStickerSvg(kind) {
  const map = {
    organic: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 140"><circle cx="70" cy="70" r="64" fill="#15803D" stroke="#BBF7D0" stroke-width="4"/><circle cx="70" cy="70" r="54" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-dasharray="5 4"/><text x="70" y="64" text-anchor="middle" font-family="Arial,sans-serif" font-weight="800" font-size="18" fill="#FFFFFF">100%</text><text x="70" y="86" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="14" fill="#DCFCE7">ORGANIC</text></svg>`,
    newbadge: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 140"><polygon points="70,6 85,26 110,18 112,44 134,56 122,78 132,102 108,108 102,132 78,122 58,134 46,112 20,112 26,86 6,70 26,54 20,28 46,28 58,6" fill="#E11D48"/><text x="70" y="76" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="26" fill="#FFFFFF">NEW!</text></svg>`,
    plantbased: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 70"><rect x="3" y="3" width="174" height="64" rx="32" fill="#064E3B" stroke="#6EE7B7" stroke-width="3"/><text x="90" y="42" text-anchor="middle" font-family="Arial,sans-serif" font-weight="800" font-size="17" fill="#ECFDF5">PLANT BASED</text></svg>`,
    artisan: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 70"><rect x="3" y="3" width="174" height="64" rx="10" fill="#78350F" stroke="#FDE68A" stroke-width="3"/><text x="90" y="33" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="15" fill="#FEF3C7">SMALL BATCH</text><text x="90" y="52" text-anchor="middle" font-family="Arial,sans-serif" font-weight="600" font-size="10" letter-spacing="2" fill="#FDE68A">HANDCRAFTED</text></svg>`,
    nosugar: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 140"><circle cx="70" cy="70" r="64" fill="#1D4ED8" stroke="#DBEAFE" stroke-width="4"/><text x="70" y="58" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="22" fill="#FFFFFF">ZERO</text><text x="70" y="80" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="14" fill="#BFDBFE">ADDED</text><text x="70" y="98" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="14" fill="#BFDBFE">SUGAR</text></svg>`,
    recyclable: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 140"><rect x="6" y="6" width="128" height="128" rx="22" fill="#FFFFFF" stroke="#0F172A" stroke-width="5"/><text x="70" y="72" text-anchor="middle" font-family="Arial,sans-serif" font-size="48" fill="#15803D">♻</text><text x="70" y="108" text-anchor="middle" font-family="Arial,sans-serif" font-weight="800" font-size="14" fill="#0F172A">RECYCLABLE</text></svg>`
  };
  return `data:image/svg+xml;utf8,${encodeURIComponent(map[kind] || map.organic)}`;
}

const BUILTIN_STICKERS = [
  { id: "organic", label: "100% Organic Seal", w: 24, h: 24, src: makeStickerSvg("organic") },
  { id: "newbadge", label: "NEW! Starburst", w: 24, h: 24, src: makeStickerSvg("newbadge") },
  { id: "plantbased", label: "Plant Based Pill", w: 38, h: 15, src: makeStickerSvg("plantbased") },
  { id: "artisan", label: "Small Batch Stamp", w: 38, h: 15, src: makeStickerSvg("artisan") },
  { id: "nosugar", label: "Zero Added Sugar", w: 24, h: 24, src: makeStickerSvg("nosugar") },
  { id: "recyclable", label: "Recyclable Mark", w: 22, h: 22, src: makeStickerSvg("recyclable") },
  { id: "masala-art", label: "Masala Chips Art", w: 66, h: 50, src: "/assets/masala-chips.svg" },
  { id: "oat-art", label: "Oat Milk Art", w: 62, h: 48, src: "/assets/oat-milk.svg" },
  { id: "matcha-art", label: "Matcha Cup Art", w: 62, h: 48, src: "/assets/matcha-latte.svg" }
];

const SHAPE_LIBRARY = [
  { kind: "rect", label: "Rectangle", icon: "▭", w: 64, h: 36, radius: 2, fill: "#EDEBE0", stroke: "#0F172A" },
  { kind: "card", label: "Rounded Card", icon: "▢", w: 72, h: 44, radius: 8, fill: "#FFF7ED", stroke: "#EA580C" },
  { kind: "pill", label: "Pill Banner", icon: "💊", w: 68, h: 14, radius: 7, fill: "#0F172A", stroke: "transparent" },
  { kind: "circle", label: "Circle Seal", icon: "●", w: 30, h: 30, radius: 0, fill: "#EA580C", stroke: "transparent" },
  { kind: "triangle", label: "Triangle", icon: "▲", w: 32, h: 28, radius: 0, fill: "#F59E0B", stroke: "transparent" },
  { kind: "star", label: "Starburst", icon: "★", w: 32, h: 32, radius: 0, fill: "#E11D48", stroke: "transparent" },
  { kind: "hexagon", label: "Hexagon", icon: "⬡", w: 32, h: 32, radius: 0, fill: "#15803D", stroke: "transparent" },
  { kind: "line", label: "Divider Line", icon: "━", w: 80, h: 2, radius: 0, fill: "#0F172A", stroke: "#0F172A" }
];

const QUICK_SWATCHES = [
  "#08080A", "#FFFFFF", "#EDEBE0", "#EA580C", "#DC2626",
  "#15803D", "#0369A1", "#6D28D9", "#F59E0B", "#FEF3C7", "#F8FAFC"
];

let activeStage = null;
let activeTransformer = null;
let activeKonvaById = new Map();
let activeHostEl = null;
let pendingInlineEditNodeId = null;
let lastTextClickMeta = { id: null, time: 0 };
let lastDragEndAt = 0;
let keyListenerBound = false;
let spacePanHeld = false;
let contextMenuOpen = false;
let fileMenuOpen = false;
let alignMenuOpen = false;
let effectsMenuOpen = false;
let frameMenuOpen = false;
const imageCache = new Map();
const filteredCanvasCache = new Map();

function getFilteredImageSource(imgObj, filterObj) {
  const css = buildImageFilterCss(filterObj);
  if (css === "none") return imgObj;
  const key = `${imgObj.src}|${css}`;
  if (filteredCanvasCache.has(key)) return filteredCanvasCache.get(key);
  const c = document.createElement("canvas");
  c.width = imgObj.naturalWidth || imgObj.width || 300;
  c.height = imgObj.naturalHeight || imgObj.height || 300;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.filter = css;
    ctx.drawImage(imgObj, 0, 0, c.width, c.height);
  }
  if (filteredCanvasCache.size > 40) filteredCanvasCache.clear();
  filteredCanvasCache.set(key, c);
  return c;
}

function getCachedImage(src, onLoad) {
  const existing = imageCache.get(src);
  if (existing && existing.complete && existing.naturalWidth > 0) {
    return existing;
  }
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => {
    imageCache.set(src, img);
    onLoad(img);
  };
  img.src = src;
  return null;
}

function softColor(hex, enabled) {
  if (!enabled || !hex || hex === "transparent") return hex;
  return simulateCmykHex(hex);
}

function closeTransientMenus() {
  const ctx = document.getElementById("canvas-context-menu");
  if (ctx) ctx.remove();
  contextMenuOpen = false;
  if (fileMenuOpen) {
    fileMenuOpen = false;
    document.getElementById("file-dropdown")?.classList.remove("open");
  }
  if (alignMenuOpen) {
    alignMenuOpen = false;
    document.getElementById("align-dropdown")?.classList.remove("open");
  }
  if (effectsMenuOpen) {
    effectsMenuOpen = false;
    document.getElementById("effects-dropdown")?.classList.remove("open");
  }
  if (frameMenuOpen) {
    frameMenuOpen = false;
    document.getElementById("frame-dropdown")?.classList.remove("open");
  }
}

function showContextMenu(clientX, clientY, node) {
  closeTransientMenus();
  if (!node) return;
  contextMenuOpen = true;
  const menu = document.createElement("div");
  menu.id = "canvas-context-menu";
  menu.className = "canvas-context-menu";
  const left = Math.min(window.innerWidth - 210, Math.max(8, clientX));
  const top = Math.min(window.innerHeight - 310, Math.max(8, clientY));
  menu.style.left = `${left}px`;
  menu.style.top = `${top}px`;

  menu.innerHTML = `
    <div class="ctx-header">${esc(node.name)}</div>
    ${node.type === "text" && !node.locked ? `<button type="button" data-ctx="edit-text"><span>✎ Edit Text</span><kbd>Enter</kbd></button><div class="ctx-sep"></div>` : ""}
    <button type="button" data-ctx="copy"><span>Copy</span><kbd>Ctrl+C</kbd></button>
    <button type="button" data-ctx="paste" ${store.state.clipboardNode ? "" : "disabled"}><span>Paste</span><kbd>Ctrl+V</kbd></button>
    <button type="button" data-ctx="duplicate"><span>Duplicate</span><kbd>Ctrl+D</kbd></button>
    <div class="ctx-sep"></div>
    <button type="button" data-ctx="front"><span>Bring to Front</span></button>
    <button type="button" data-ctx="forward"><span>Bring Forward</span></button>
    <button type="button" data-ctx="backward"><span>Send Backward</span></button>
    <button type="button" data-ctx="back"><span>Send to Back</span></button>
    <div class="ctx-sep"></div>
    <button type="button" data-ctx="align-center"><span>Center Horizontally</span></button>
    <button type="button" data-ctx="align-middle"><span>Center Vertically</span></button>
    <button type="button" data-ctx="lock"><span>${node.locked ? "Unlock Element" : "Lock Element"}</span></button>
    <div class="ctx-sep"></div>
    <button type="button" class="ctx-danger" data-ctx="delete" ${node.locked ? "disabled" : ""}><span>Delete</span><kbd>Del</kbd></button>
  `;

  document.body.appendChild(menu);

  menu.querySelectorAll("[data-ctx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const action = btn.dataset.ctx;
      closeTransientMenus();
      if (action === "edit-text") triggerInlineEditForNode(node.id);
      else if (action === "copy") store.copySelectedNode();
      else if (action === "paste") store.pasteClipboardNode();
      else if (action === "duplicate") store.duplicateNodeById(node.id);
      else if (action === "front" || action === "forward" || action === "backward" || action === "back") {
        store.reorderNode(node.id, action);
      } else if (action === "align-center" || action === "align-middle") {
        const align = action === "align-center" ? "center" : "middle";
        store.mutateActiveProject((d) => {
          const target = d.nodes.find((item) => item.id === node.id);
          if (!target || target.locked) return;
          Object.assign(target, computeAlignedPositionMm(target, d.widthMm, d.heightMm, align));
        });
      } else if (action === "lock") {
        store.toggleNodeLock(node.id);
      } else if (action === "delete") {
        store.deleteNodeById(node.id);
      }
    });
  });
}

function triggerInlineEditForNode(nodeId) {
  if (!nodeId || !activeStage || !activeHostEl) return false;
  const doc = store.getActiveProject();
  if (!doc) return false;
  const node = doc.nodes.find((n) => n.id === nodeId && n.type === "text" && !n.locked);
  const konvaNode = activeKonvaById.get(nodeId);
  if (!node || !konvaNode) return false;
  openInlineTextEditor(konvaNode, node, activeStage, activeHostEl, activeTransformer);
  return true;
}

function openInlineTextEditor(konvaText, node, stage, hostEl, transformer = activeTransformer) {
  if (!konvaText || !node || node.locked || !stage) return;
  const existing = document.getElementById("inline-text-editor");
  if (existing) existing.remove();

  const scale = stage.scaleX() || 1;
  const stageRect = stage.container().getBoundingClientRect();
  const absPos = konvaText.getAbsolutePosition();

  const textarea = document.createElement("textarea");
  textarea.id = "inline-text-editor";
  textarea.className = "inline-text-editor";
  textarea.value = node.text || "";
  textarea.setAttribute("aria-label", `Edit ${node.name || "text"} directly on canvas`);
  textarea.spellcheck = true;

  const widthPx = Math.max(72, mmToPx(node.widthMm) * scale);
  const minHeightPx = Math.max(24, Math.max(konvaText.height ? konvaText.height() : 0, mmToPx(node.heightMm)) * scale);

  textarea.style.left = `${stageRect.left + absPos.x}px`;
  textarea.style.top = `${stageRect.top + absPos.y}px`;
  textarea.style.width = `${widthPx}px`;
  textarea.style.minHeight = `${minHeightPx}px`;
  textarea.style.fontSize = `${(node.fontSizePt || 10) * 1.333 * scale}px`;
  textarea.style.fontFamily = `'${node.fontFamily || "Figtree"}', sans-serif`;
  textarea.style.fontWeight = node.fontWeight || "400";
  textarea.style.fontStyle = node.fontStyle || "normal";
  textarea.style.textDecoration = node.underline ? "underline" : "none";
  textarea.style.textTransform = node.uppercase ? "uppercase" : "none";
  textarea.style.letterSpacing = node.letterSpacing ? `${node.letterSpacing * scale}px` : "normal";
  textarea.style.textAlign = node.align || "left";
  textarea.style.lineHeight = String(node.lineHeight || 1.25);
  textarea.style.color = node.fill || "#08080A";
  textarea.style.caretColor = "#8B5CF6";
  if (node.rotation) {
    textarea.style.transform = `rotate(${node.rotation}deg)`;
    textarea.style.transformOrigin = "top left";
  }

  const quickPill = document.getElementById("canva-quick-actions");
  const prevPillDisplay = quickPill ? quickPill.style.display : "";
  if (quickPill) quickPill.style.display = "none";

  konvaText.hide();
  if (transformer) transformer.hide();
  stage.batchDraw();
  document.body.appendChild(textarea);

  const syncHeight = () => {
    textarea.style.height = "auto";
    textarea.style.height = `${Math.max(minHeightPx, textarea.scrollHeight + 4)}px`;
  };
  syncHeight();

  const openedAt = Date.now();
  textarea.focus();
  textarea.select();

  let finished = false;
  const commit = (save) => {
    if (finished) return;
    finished = true;
    const nextText = textarea.value;
    const measuredH = textarea.scrollHeight;
    textarea.remove();
    if (save && nextText !== node.text) {
      const nextHeightMm = Math.max(node.heightMm || 8, roundTo(pxToMm(measuredH / scale), 1));
      store.mutateActiveProject((d) => {
        const target = d.nodes.find((item) => item.id === node.id);
        if (target) {
          target.text = nextText;
          if (nextHeightMm > (target.heightMm || 0)) {
            target.heightMm = nextHeightMm;
          }
        }
      });
    } else {
      if (konvaText.getStage()) {
        konvaText.show();
        if (transformer) transformer.show();
        stage.batchDraw();
      }
      if (quickPill) quickPill.style.display = prevPillDisplay;
    }
  };

  textarea.addEventListener("input", syncHeight);
  textarea.addEventListener("mousedown", (e) => e.stopPropagation());
  textarea.addEventListener("click", (e) => e.stopPropagation());
  textarea.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.key === "Escape") {
      e.preventDefault();
      commit(false);
    } else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      commit(true);
    }
  });
  textarea.addEventListener("blur", () => {
    if (Date.now() - openedAt < 90) {
      requestAnimationFrame(() => {
        if (!finished && document.body.contains(textarea)) textarea.focus();
      });
      return;
    }
    commit(true);
  });
}

function updateFloatingQuickActions(hostEl, doc, state) {
  const pill = document.getElementById("canva-quick-actions");
  if (!pill || !hostEl) return;
  const selected = doc.nodes.find((n) => n.id === state.selectedNodeId && n.panel === state.activePanel && n.visible);
  const isFullBg = selected && selected.locked && selected.xMm <= 0.5 && selected.yMm <= 0.5 && selected.widthMm >= doc.widthMm - 1;
  if (!selected || isFullBg) {
    pill.style.display = "none";
    return;
  }
  const scale = state.zoom || 0.9;
  const xPx = mmToPx(selected.xMm) * scale;
  const yPx = mmToPx(selected.yMm) * scale;
  const wPx = mmToPx(selected.widthMm) * scale;
  const stageW = mmToPx(doc.widthMm) * scale;

  const centerX = Math.max(90, Math.min(stageW - 90, xPx + wPx / 2));
  const topY = Math.max(-44, yPx - 44);
  pill.style.display = "inline-flex";
  pill.style.left = `${centerX}px`;
  pill.style.top = `${topY}px`;
}

function mountKonvaCanvas(hostEl, doc, state) {
  if (!hostEl || !window.Konva) return;
  document.getElementById("inline-text-editor")?.remove();
  if (activeStage) {
    activeStage.destroy();
    activeStage = null;
  }

  const scale = state.zoom || 0.9;
  const fullW = mmToPx(doc.widthMm);
  const fullH = mmToPx(doc.heightMm);
  const stageW = Math.round(fullW * scale);
  const stageH = Math.round(fullH * scale);
  const cmyk = Boolean(state.softProofCmyk);

  const stage = new window.Konva.Stage({
    container: hostEl,
    width: stageW,
    height: stageH,
    scaleX: scale,
    scaleY: scale
  });
  activeStage = stage;

  const bgLayer = new window.Konva.Layer({ listening: false });
  const layer = new window.Konva.Layer();
  const guideLayer = new window.Konva.Layer({ listening: false });
  stage.add(bgLayer);
  stage.add(layer);
  stage.add(guideLayer);

  bgLayer.add(new window.Konva.Rect({
    x: 0,
    y: 0,
    width: fullW,
    height: fullH,
    fill: softColor(doc.backgroundColor || "#FFFFFF", cmyk)
  }));

  // Optional 10mm grid
  if (state.showGrid) {
    for (let xMm = 10; xMm < doc.widthMm; xMm += 10) {
      const px = mmToPx(xMm);
      guideLayer.add(new window.Konva.Line({
        points: [px, 0, px, fullH],
        stroke: "rgba(128, 128, 128, 0.25)",
        strokeWidth: 0.75
      }));
    }
    for (let yMm = 10; yMm < doc.heightMm; yMm += 10) {
      const py = mmToPx(yMm);
      guideLayer.add(new window.Konva.Line({
        points: [0, py, fullW, py],
        stroke: "rgba(128, 128, 128, 0.25)",
        strokeWidth: 0.75
      }));
    }
  }

  const panelNodes = doc.nodes.filter((n) => n.visible && n.panel === state.activePanel);
  const transformer = new window.Konva.Transformer({
    borderStroke: "#8B5CF6",
    borderStrokeWidth: 1.5,
    anchorStroke: "#8B5CF6",
    anchorFill: "#FFFFFF",
    anchorCornerRadius: 3,
    anchorSize: 9,
    rotateEnabled: true,
    rotationSnaps: [0, 45, 90, 135, 180, 225, 270, 315],
    keepRatio: false
  });

  const vGuide = new window.Konva.Line({ points: [0, 0, 0, fullH], stroke: "#EC4899", strokeWidth: 1, dash: [4, 4], visible: false });
  const hGuide = new window.Konva.Line({ points: [0, 0, fullW, 0], stroke: "#EC4899", strokeWidth: 1, dash: [4, 4], visible: false });
  guideLayer.add(vGuide);
  guideLayer.add(hGuide);

  const selectedKonvaNodes = [];
  const selectedIdsSet = new Set(state.selectedNodeIds?.length ? state.selectedNodeIds : (state.selectedNodeId ? [state.selectedNodeId] : []));
  const konvaById = new Map();

  panelNodes.forEach((node) => {
    const x = mmToPx(node.xMm);
    const y = mmToPx(node.yMm);
    const w = mmToPx(node.widthMm);
    const h = mmToPx(node.heightMm);

    let konvaNode = null;
    const isCenteredShape = node.type === "shape" && ["circle", "triangle", "star", "hexagon"].includes(node.shapeKind);

    if (node.type === "shape") {
      const fill = softColor(node.fill || "#F5F2F7", cmyk);
      const stroke = softColor(node.stroke || "transparent", cmyk);
      const strokeWidth = mmToPx(node.strokeWidthMm || 0);

      if (node.shapeKind === "circle") {
        konvaNode = new window.Konva.Ellipse({
          id: node.id,
          x: x + w / 2,
          y: y + h / 2,
          radiusX: Math.max(4, w / 2),
          radiusY: Math.max(4, h / 2),
          fill,
          stroke,
          strokeWidth,
          opacity: node.opacity ?? 1,
          rotation: node.rotation || 0,
          draggable: !node.locked
        });
      } else if (node.shapeKind === "triangle") {
        konvaNode = new window.Konva.RegularPolygon({
          id: node.id,
          x: x + w / 2,
          y: y + h / 2,
          sides: 3,
          radius: Math.max(6, Math.min(w, h) / 2),
          fill,
          stroke,
          strokeWidth,
          opacity: node.opacity ?? 1,
          rotation: node.rotation || 0,
          draggable: !node.locked
        });
      } else if (node.shapeKind === "hexagon") {
        konvaNode = new window.Konva.RegularPolygon({
          id: node.id,
          x: x + w / 2,
          y: y + h / 2,
          sides: 6,
          radius: Math.max(6, Math.min(w, h) / 2),
          fill,
          stroke,
          strokeWidth,
          opacity: node.opacity ?? 1,
          rotation: node.rotation || 0,
          draggable: !node.locked
        });
      } else if (node.shapeKind === "star") {
        konvaNode = new window.Konva.Star({
          id: node.id,
          x: x + w / 2,
          y: y + h / 2,
          numPoints: 5,
          innerRadius: Math.max(4, Math.min(w, h) * 0.23),
          outerRadius: Math.max(8, Math.min(w, h) / 2),
          fill,
          stroke,
          strokeWidth,
          opacity: node.opacity ?? 1,
          rotation: node.rotation || 0,
          draggable: !node.locked
        });
      } else {
        konvaNode = new window.Konva.Rect({
          id: node.id,
          x,
          y,
          width: w,
          height: node.shapeKind === "line" ? Math.max(2, h) : h,
          fill,
          stroke,
          strokeWidth,
          cornerRadius: mmToPx(node.cornerRadiusMm || 0),
          opacity: node.opacity ?? 1,
          rotation: node.rotation || 0,
          draggable: !node.locked
        });
      }
    } else if (node.type === "text") {
      const weightBold = node.fontWeight === "700" || node.fontWeight === "600" || node.fontWeight === "800";
      const isItalic = node.fontStyle === "italic";
      const fontStyle = `${weightBold ? "bold" : ""} ${isItalic ? "italic" : ""}`.trim() || "normal";
      const displayText = node.uppercase ? String(node.text || "").toUpperCase() : String(node.text || "");
      const effect = node.textEffect || (node.shadowEnabled ? "shadow" : "none");
      const baseFill = softColor(node.fill || "#08080A", cmyk);
      const effColor = softColor(node.effectColor || (effect === "neon" ? "#A855F7" : effect === "pill" ? "#0F172A" : "#000000"), cmyk);
      const curve = Number(node.curve) || 0;

      const textFill = effect === "hollow" ? "transparent" : baseFill;
      const textStroke = (effect === "outline" || effect === "hollow") ? (effect === "hollow" ? baseFill : effColor) : undefined;
      const textStrokeW = effect === "hollow" ? 1.5 : effect === "outline" ? 1.8 : 0;
      const shadowProps = effect === "shadow"
        ? { shadowColor: effColor, shadowBlur: 4, shadowOffsetX: 2.5, shadowOffsetY: 2.5, shadowOpacity: 0.5 }
        : effect === "lift"
          ? { shadowColor: "#000000", shadowBlur: 14, shadowOffsetX: 0, shadowOffsetY: 4, shadowOpacity: 0.42 }
          : effect === "neon"
            ? { shadowColor: effColor, shadowBlur: 16, shadowOffsetX: 0, shadowOffsetY: 0, shadowOpacity: 0.95 }
            : { shadowBlur: 0 };

      if (Math.abs(curve) >= 2 && window.Konva.TextPath) {
        konvaNode = new window.Konva.TextPath({
          id: node.id,
          x,
          y,
          text: displayText,
          data: buildCurvedTextSvgPath(w, curve),
          fontSize: (node.fontSizePt || 10) * 1.333,
          fontFamily: node.fontFamily || "Figtree",
          fontStyle,
          letterSpacing: node.letterSpacing || 1,
          fill: textFill,
          stroke: textStroke,
          strokeWidth: textStrokeW,
          fillAfterStrokeEnabled: true,
          align: "center",
          ...shadowProps,
          opacity: node.opacity ?? 1,
          rotation: node.rotation || 0,
          draggable: !node.locked && !state.drawMode
        });
      } else if (effect === "pill") {
        const grp = new window.Konva.Group({
          id: node.id,
          x,
          y,
          opacity: node.opacity ?? 1,
          rotation: node.rotation || 0,
          draggable: !node.locked && !state.drawMode
        });
        const tObj = new window.Konva.Text({
          x: 8,
          y: 5,
          width: Math.max(20, w - 16),
          text: displayText,
          fontSize: (node.fontSizePt || 10) * 1.333,
          fontFamily: node.fontFamily || "Figtree",
          fontStyle,
          textDecoration: node.underline ? "underline" : "",
          letterSpacing: node.letterSpacing || 0,
          fill: baseFill,
          align: node.align || "center",
          lineHeight: node.lineHeight || 1.25
        });
        const pillH = Math.max(h, tObj.height() + 10);
        grp.add(new window.Konva.Rect({
          width: w,
          height: pillH,
          fill: effColor,
          cornerRadius: Math.min(18, pillH / 2)
        }));
        grp.add(tObj);
        konvaNode = grp;
      } else {
        konvaNode = new window.Konva.Text({
          id: node.id,
          x,
          y,
          width: w,
          text: displayText,
          fontSize: (node.fontSizePt || 10) * 1.333,
          fontFamily: node.fontFamily || "Figtree",
          fontStyle,
          textDecoration: node.underline ? "underline" : "",
          letterSpacing: node.letterSpacing || 0,
          fill: textFill,
          stroke: textStroke,
          strokeWidth: textStrokeW,
          fillAfterStrokeEnabled: true,
          align: node.align || "left",
          lineHeight: node.lineHeight || 1.25,
          ...shadowProps,
          opacity: node.opacity ?? 1,
          rotation: node.rotation || 0,
          draggable: !node.locked && !state.drawMode
        });
      }

      konvaNode.on("dblclick dbltap", (e) => {
        e.cancelBubble = true;
        if (!state.drawMode) openInlineTextEditor(konvaNode, node, stage, hostEl, transformer);
      });
    } else if (node.type === "drawing") {
      const ptsPx = (node.pointsMm || []).map((val) => mmToPx(val));
      konvaNode = new window.Konva.Line({
        id: node.id,
        x,
        y,
        points: ptsPx,
        stroke: softColor(node.stroke || "#08080A", cmyk),
        strokeWidth: Math.max(1.5, mmToPx(node.strokeWidthMm || 1.2)),
        tension: 0.45,
        lineCap: "round",
        lineJoin: "round",
        hitStrokeWidth: 14,
        opacity: node.opacity ?? 1,
        rotation: node.rotation || 0,
        draggable: !node.locked && !state.drawMode
      });
    } else if (node.type === "badge") {
      const group = new window.Konva.Group({
        id: node.id,
        x,
        y,
        opacity: node.opacity ?? 1,
        rotation: node.rotation || 0,
        draggable: !node.locked && !state.drawMode
      });
      group.add(new window.Konva.Rect({ width: w, height: h, fill: "transparent" }));
      const badgeUrl = getBadgeSvgDataUrl(node.badgeKind, { licenseNumber: node.licenseNumber || "10021022000148" });
      const cached = getCachedImage(badgeUrl, (imgObj) => {
        group.add(new window.Konva.Image({ image: imgObj, width: w, height: h }));
        layer.batchDraw();
      });
      if (cached) {
        group.add(new window.Konva.Image({ image: cached, width: w, height: h }));
      }
      konvaNode = group;
    } else if (node.type === "image") {
      const group = new window.Konva.Group({
        id: node.id,
        x,
        y,
        opacity: node.opacity ?? 1,
        rotation: node.rotation || 0,
        clipFunc: getFrameClipFunc(node.frameKind, w, h),
        draggable: !node.locked && !state.drawMode
      });
      group.add(new window.Konva.Rect({ width: w, height: h, fill: "transparent" }));
      const addImg = (imgObj) => {
        const filteredSrc = getFilteredImageSource(imgObj, node.photoFilter);
        group.add(new window.Konva.Image({
          image: filteredSrc,
          width: w,
          height: h,
          scaleX: node.flipX ? -1 : 1,
          offsetX: node.flipX ? w : 0,
          scaleY: node.flipY ? -1 : 1,
          offsetY: node.flipY ? h : 0
        }));
      };
      const cached = getCachedImage(node.src, (imgObj) => {
        addImg(imgObj);
        layer.batchDraw();
      });
      if (cached) addImg(cached);
      konvaNode = group;
    } else if (node.type === "nutrition") {
      const group = new window.Konva.Group({
        id: node.id,
        x,
        y,
        opacity: node.opacity ?? 1,
        rotation: node.rotation || 0,
        draggable: !node.locked
      });
      const bg = softColor(node.backgroundColor || "#FFFFFF", cmyk);
      const accent = softColor(node.accentColor || "#08080A", cmyk);
      const ink = softColor(node.textColor || "#08080A", cmyk);
      group.add(new window.Konva.Rect({ width: w, height: h, fill: bg, stroke: accent, strokeWidth: 1.5, cornerRadius: 2 }));
      group.add(new window.Konva.Rect({ x: 0, y: 0, width: w, height: 18, fill: accent }));
      group.add(new window.Konva.Text({
        x: 6,
        y: 4,
        width: w - 12,
        text: `NUTRITION FACTS (${COUNTRY_RULES[doc.country]?.nutritionFormat || "STD"})`,
        fontSize: 8.5,
        fontFamily: "IBM Plex Mono",
        fontStyle: "bold",
        fill: "#FFFFFF"
      }));
      group.add(new window.Konva.Text({
        x: 6,
        y: 23,
        width: w - 12,
        text: `Serving: ${doc.nutrition?.servingLabel || "1 Serving"}\nEnergy: ${doc.nutrition?.energyKcal ?? 150} kcal\nProtein: ${doc.nutrition?.proteinG ?? 2} g\nTotal Fat: ${doc.nutrition?.totalFatG ?? 5} g\nSat. Fat: ${doc.nutrition?.saturatedFatG ?? 1.5} g\nCarbs: ${doc.nutrition?.carbohydrateG ?? 20} g\nSugars: ${doc.nutrition?.totalSugarsG ?? 2} g\nSodium: ${doc.nutrition?.sodiumMg ?? 180} mg`,
        fontSize: 9,
        fontFamily: "IBM Plex Mono",
        fill: ink,
        lineHeight: 1.38
      }));
      konvaNode = group;
    } else if (node.type === "barcode") {
      const group = new window.Konva.Group({
        id: node.id,
        x,
        y,
        opacity: node.opacity ?? 1,
        rotation: node.rotation || 0,
        draggable: !node.locked
      });
      const barInk = softColor(node.barColor || "#08080A", cmyk);
      const codeStr = String(node.value || node.barcodeValue || "8901234567890");
      group.add(new window.Konva.Rect({ width: w, height: h, fill: "#FFFFFF", stroke: barInk, strokeWidth: 1 }));
      for (let bx = 6, idx = 0; bx < w - 6; bx += 3.2, idx++) {
        const ch = codeStr.charCodeAt(idx % codeStr.length) || 48;
        const barW = (ch + idx) % 3 === 0 ? 2.1 : 1.1;
        group.add(new window.Konva.Rect({ x: bx, y: 5, width: barW, height: Math.max(8, h - 18), fill: barInk }));
      }
      group.add(new window.Konva.Text({
        x: 4,
        y: h - 11,
        width: w - 8,
        align: "center",
        text: codeStr,
        fontSize: 8.5,
        fontFamily: "IBM Plex Mono",
        fill: barInk
      }));
      konvaNode = group;
    }

    if (konvaNode) {
      konvaById.set(node.id, konvaNode);
      konvaNode.on("click tap", (e) => {
        if (state.drawMode) return;
        e.cancelBubble = true;
        closeTransientMenus();

        const isShift = Boolean(e.evt?.shiftKey);
        if (node.type === "text" && !node.locked && !isShift && !store.state.copiedStyle) {
          if (Date.now() - lastDragEndAt < 250) return;
          const now = Date.now();
          const isDoubleClick = lastTextClickMeta.id === node.id && (now - lastTextClickMeta.time) < 500;
          const isAlreadySoleSelected = state.selectedNodeId === node.id && (state.selectedNodeIds?.length || 1) <= 1;
          lastTextClickMeta = { id: node.id, time: now };

          if (isAlreadySoleSelected) {
            openInlineTextEditor(konvaNode, node, stage, hostEl, transformer);
            return;
          }
          if (isDoubleClick) {
            pendingInlineEditNodeId = node.id;
            store.selectNode(node.id, false);
            return;
          }
        }
        store.selectNode(node.id, isShift);
      });

      konvaNode.on("contextmenu", (e) => {
        e.evt.preventDefault();
        e.cancelBubble = true;
        if (store.state.selectedNodeId !== node.id) {
          store.selectNode(node.id, false);
        }
        showContextMenu(e.evt.clientX, e.evt.clientY, node);
      });

      konvaNode.on("dragstart", () => {
        closeTransientMenus();
        if (node.locked) return;
        const dock = document.getElementById("trash-dock");
        if (dock) dock.classList.add("visible");
      });

      konvaNode.on("dragmove", (e) => {
        const dock = document.getElementById("trash-dock");
        if (dock && e?.evt) {
          const rect = dock.getBoundingClientRect();
          const cx = e.evt.clientX ?? (e.evt.touches?.[0]?.clientX || 0);
          const cy = e.evt.clientY ?? (e.evt.touches?.[0]?.clientY || 0);
          const pad = 18;
          const over = cx >= rect.left - pad && cx <= rect.right + pad && cy >= rect.top - pad && cy <= rect.bottom + pad;
          dock.classList.toggle("hover", over);
          konvaNode.opacity(over ? 0.5 : (node.opacity ?? 1));
        }

        const box = konvaNode.getClientRect({ relativeTo: layer });
        const cx = box.x + box.width / 2;
        const cy = box.y + box.height / 2;
        const stageCx = fullW / 2;
        const stageCy = fullH / 2;
        const safePad = mmToPx(SAFE_MARGIN_MM);
        const snapThresh = 5;

        let snappedX = false;
        let snappedY = false;

        if (Math.abs(cx - stageCx) < snapThresh) {
          konvaNode.x(konvaNode.x() + (stageCx - cx));
          vGuide.points([stageCx, 0, stageCx, fullH]);
          vGuide.visible(true);
          snappedX = true;
        } else if (Math.abs(box.x - safePad) < snapThresh) {
          konvaNode.x(konvaNode.x() + (safePad - box.x));
          vGuide.points([safePad, 0, safePad, fullH]);
          vGuide.visible(true);
          snappedX = true;
        }

        if (Math.abs(cy - stageCy) < snapThresh) {
          konvaNode.y(konvaNode.y() + (stageCy - cy));
          hGuide.points([0, stageCy, fullW, stageCy]);
          hGuide.visible(true);
          snappedY = true;
        } else if (Math.abs(box.y - safePad) < snapThresh) {
          konvaNode.y(konvaNode.y() + (safePad - box.y));
          hGuide.points([0, safePad, fullW, safePad]);
          hGuide.visible(true);
          snappedY = true;
        }

        // Snap to custom ruler guides
        for (const g of (store.state.customGuides || [])) {
          const gPx = mmToPx(g.posMm);
          if (g.orientation === "vertical" && !snappedX) {
            if (Math.abs(box.x - gPx) < snapThresh) {
              konvaNode.x(konvaNode.x() + (gPx - box.x));
              vGuide.points([gPx, 0, gPx, fullH]);
              vGuide.visible(true);
              snappedX = true;
            } else if (Math.abs(cx - gPx) < snapThresh) {
              konvaNode.x(konvaNode.x() + (gPx - cx));
              vGuide.points([gPx, 0, gPx, fullH]);
              vGuide.visible(true);
              snappedX = true;
            }
          } else if (g.orientation === "horizontal" && !snappedY) {
            if (Math.abs(box.y - gPx) < snapThresh) {
              konvaNode.y(konvaNode.y() + (gPx - box.y));
              hGuide.points([0, gPx, fullW, gPx]);
              hGuide.visible(true);
              snappedY = true;
            } else if (Math.abs(cy - gPx) < snapThresh) {
              konvaNode.y(konvaNode.y() + (gPx - cy));
              hGuide.points([0, gPx, fullW, gPx]);
              hGuide.visible(true);
              snappedY = true;
            }
          }
        }

        if (!snappedX) vGuide.visible(false);
        if (!snappedY) hGuide.visible(false);
        guideLayer.batchDraw();
      });

      konvaNode.on("dragend", (e) => {
        lastDragEndAt = Date.now();
        vGuide.visible(false);
        hGuide.visible(false);
        guideLayer.batchDraw();
        const dock = document.getElementById("trash-dock");
        let droppedInTrash = false;
        if (dock) {
          const rect = dock.getBoundingClientRect();
          const cx = e?.evt?.clientX ?? (e?.evt?.changedTouches?.[0]?.clientX || 0);
          const cy = e?.evt?.clientY ?? (e?.evt?.changedTouches?.[0]?.clientY || 0);
          const pad = 18;
          droppedInTrash = dock.classList.contains("hover") || (cx >= rect.left - pad && cx <= rect.right + pad && cy >= rect.top - pad && cy <= rect.bottom + pad);
          dock.classList.remove("visible", "hover");
        }
        if (droppedInTrash && !node.locked) {
          store.deleteNodeById(node.id);
          return;
        }
        konvaNode.opacity(node.opacity ?? 1);
        const nx = roundTo(pxToMm(isCenteredShape ? konvaNode.x() - w / 2 : konvaNode.x()), 1);
        const ny = roundTo(pxToMm(isCenteredShape ? konvaNode.y() - h / 2 : konvaNode.y()), 1);
        const deltaX = roundTo(nx - node.xMm, 1);
        const deltaY = roundTo(ny - node.yMm, 1);
        store.mutateActiveProject((d) => {
          const multiDrag = selectedIdsSet.size > 1 && selectedIdsSet.has(node.id);
          if (multiDrag) {
            d.nodes.forEach((item) => {
              if (selectedIdsSet.has(item.id) && !item.locked) {
                item.xMm = roundTo(item.xMm + deltaX, 1);
                item.yMm = roundTo(item.yMm + deltaY, 1);
              }
            });
          } else {
            const target = d.nodes.find((item) => item.id === node.id);
            if (target) {
              target.xMm = nx;
              target.yMm = ny;
            }
          }
        });
      });

      konvaNode.on("transformend", () => {
        const sx = konvaNode.scaleX();
        const sy = konvaNode.scaleY();
        konvaNode.scaleX(1);
        konvaNode.scaleY(1);
        const nextW = Math.max(5, roundTo(node.widthMm * Math.abs(sx), 1));
        const nextH = Math.max(2, roundTo(node.heightMm * Math.abs(sy), 1));
        const nextX = roundTo(pxToMm(isCenteredShape ? konvaNode.x() - mmToPx(nextW) / 2 : konvaNode.x()), 1);
        const nextY = roundTo(pxToMm(isCenteredShape ? konvaNode.y() - mmToPx(nextH) / 2 : konvaNode.y()), 1);
        const nextRot = roundTo(konvaNode.rotation(), 1);
        store.mutateActiveProject((d) => {
          const target = d.nodes.find((item) => item.id === node.id);
          if (target) {
            target.xMm = nextX;
            target.yMm = nextY;
            target.widthMm = nextW;
            target.heightMm = nextH;
            target.rotation = nextRot;
            if (target.type === "drawing" && Array.isArray(target.pointsMm)) {
              target.pointsMm = target.pointsMm.map((v, i) => roundTo(v * (i % 2 === 0 ? Math.abs(sx) : Math.abs(sy)), 2));
            }
          }
        });
      });

      layer.add(konvaNode);
      if (selectedIdsSet.has(node.id) && !node.locked && !state.drawMode) {
        selectedKonvaNodes.push(konvaNode);
      }
    }
  });

  if (selectedKonvaNodes.length > 0) {
    transformer.nodes(selectedKonvaNodes);
  }

  // Render custom ruler guides
  for (const g of (state.customGuides || [])) {
    const gPx = mmToPx(g.posMm);
    guideLayer.add(new window.Konva.Line({
      points: g.orientation === "vertical" ? [gPx, 0, gPx, fullH] : [0, gPx, fullW, gPx],
      stroke: "#06B6D4",
      strokeWidth: 1,
      dash: [6, 4]
    }));
  }

  if (state.showSafeZone) {
    const pad = mmToPx(SAFE_MARGIN_MM);
    guideLayer.add(new window.Konva.Rect({
      x: pad,
      y: pad,
      width: fullW - pad * 2,
      height: fullH - pad * 2,
      stroke: "#10B981",
      strokeWidth: 1,
      dash: [5, 4]
    }));
  }

  if (state.showBleed) {
    const b = mmToPx(BLEED_MM);
    guideLayer.add(new window.Konva.Rect({
      x: b,
      y: b,
      width: fullW - b * 2,
      height: fullH - b * 2,
      stroke: "#F43F5E",
      strokeWidth: 0.75,
      dash: [3, 3]
    }));
  }

  // Shift+Drag Marquee selection OR Freehand Draw Mode on stage
  const marqueeRect = new window.Konva.Rect({
    fill: "rgba(139, 92, 246, 0.14)",
    stroke: "#8B5CF6",
    strokeWidth: 1,
    visible: false
  });
  guideLayer.add(marqueeRect);

  let isDrawing = false;
  let activeDrawLine = null;
  let activeDrawPts = [];
  let marqueeStart = null;

  stage.on("mousedown touchstart", (e) => {
    const pos = stage.getRelativePointerPosition();
    if (!pos) return;

    if (state.drawMode) {
      isDrawing = true;
      activeDrawPts = [pos.x, pos.y];
      const strokeW = state.drawTool === "highlighter" ? mmToPx((state.drawSizeMm || 1.2) * 3)
        : state.drawTool === "marker" ? mmToPx((state.drawSizeMm || 1.2) * 1.8)
          : Math.max(1.5, mmToPx(state.drawSizeMm || 1.2));
      const strokeOpacity = state.drawTool === "highlighter" ? 0.35 : (state.drawOpacity ?? 1);
      activeDrawLine = new window.Konva.Line({
        points: activeDrawPts,
        stroke: state.drawColor || "#08080A",
        strokeWidth: strokeW,
        opacity: strokeOpacity,
        tension: 0.45,
        lineCap: "round",
        lineJoin: "round"
      });
      guideLayer.add(activeDrawLine);
      guideLayer.batchDraw();
      return;
    }

    if (e.evt?.shiftKey && e.target === stage) {
      marqueeStart = pos;
      marqueeRect.setAttrs({ x: pos.x, y: pos.y, width: 0, height: 0, visible: true });
      guideLayer.batchDraw();
    }
  });

  stage.on("mousemove touchmove", () => {
    const pos = stage.getRelativePointerPosition();
    if (!pos) return;
    if (isDrawing && activeDrawLine) {
      activeDrawPts.push(pos.x, pos.y);
      activeDrawLine.points(activeDrawPts);
      guideLayer.batchDraw();
      return;
    }
    if (marqueeStart) {
      marqueeRect.setAttrs({
        x: Math.min(marqueeStart.x, pos.x),
        y: Math.min(marqueeStart.y, pos.y),
        width: Math.abs(pos.x - marqueeStart.x),
        height: Math.abs(pos.y - marqueeStart.y)
      });
      guideLayer.batchDraw();
    }
  });

  stage.on("mouseup touchend", () => {
    if (isDrawing && activeDrawLine) {
      isDrawing = false;
      activeDrawLine.destroy();
      activeDrawLine = null;
      guideLayer.batchDraw();

      if (activeDrawPts.length >= 4) {
        const ptsMm = activeDrawPts.map((v) => roundTo(pxToMm(v), 2));
        const autoShape = state.drawAutoShape ? detectAutoShapeFromStroke(ptsMm) : null;
        const baseW = state.drawTool === "highlighter" ? (state.drawSizeMm || 1.2) * 3
          : state.drawTool === "marker" ? (state.drawSizeMm || 1.2) * 1.8
            : (state.drawSizeMm || 1.2);
        const op = state.drawTool === "highlighter" ? 0.35 : (state.drawOpacity ?? 1);

        if (autoShape) {
          addNodeAndSelect({
            id: `draw-shp-${Date.now()}`,
            type: "shape",
            panel: state.activePanel,
            name: `Auto ${autoShape.kind[0].toUpperCase() + autoShape.kind.slice(1)}`,
            shapeKind: autoShape.kind,
            xMm: autoShape.xMm,
            yMm: autoShape.yMm,
            widthMm: autoShape.widthMm,
            heightMm: autoShape.kind === "line" ? Math.max(1, baseW) : autoShape.heightMm,
            fill: autoShape.kind === "line" ? (state.drawColor || "#08080A") : "transparent",
            stroke: state.drawColor || "#08080A",
            strokeWidthMm: roundTo(baseW, 1),
            cornerRadiusMm: autoShape.kind === "rect" ? 2 : 0,
            rotation: autoShape.rotation,
            locked: false,
            visible: true,
            opacity: op
          });
          store.showToast(`Auto-Shape: Snapped to ${autoShape.kind}!`);
        } else {
          const xs = ptsMm.filter((_, i) => i % 2 === 0);
          const ys = ptsMm.filter((_, i) => i % 2 === 1);
          const minX = Math.min(...xs);
          const minY = Math.min(...ys);
          const relPts = ptsMm.map((v, i) => roundTo(v - (i % 2 === 0 ? minX : minY), 2));
          addNodeAndSelect({
            id: `draw-${Date.now()}`,
            type: "drawing",
            panel: state.activePanel,
            name: state.drawTool === "highlighter" ? "Highlighter Stroke" : "Freehand Stroke",
            xMm: roundTo(minX, 1),
            yMm: roundTo(minY, 1),
            widthMm: Math.max(4, roundTo(Math.max(...xs) - minX, 1)),
            heightMm: Math.max(4, roundTo(Math.max(...ys) - minY, 1)),
            pointsMm: relPts,
            stroke: state.drawColor || "#08080A",
            strokeWidthMm: roundTo(baseW, 1),
            rotation: 0,
            locked: false,
            visible: true,
            opacity: op
          });
        }
      }
      activeDrawPts = [];
      return;
    }

    if (marqueeStart) {
      const box = marqueeRect.getClientRect();
      marqueeRect.visible(false);
      marqueeStart = null;
      guideLayer.batchDraw();
      if (box.width > 4 || box.height > 4) {
        const hitIds = [];
        panelNodes.forEach((n) => {
          if (n.locked) return;
          const kn = konvaById.get(n.id);
          if (!kn) return;
          const nb = kn.getClientRect();
          const overlaps = !(nb.x + nb.width < box.x || nb.x > box.x + box.width || nb.y + nb.height < box.y || nb.y > box.y + box.height);
          if (overlaps) hitIds.push(n.id);
        });
        if (hitIds.length > 0) {
          store.setState({ selectedNodeIds: hitIds, selectedNodeId: hitIds[0] });
        }
      }
    }
  });

  layer.add(transformer);
  stage.on("click tap", (e) => {
    if (state.drawMode) return;
    closeTransientMenus();
    if (e.target === stage) {
      store.setState({ selectedNodeId: null, selectedNodeIds: [], copiedStyle: null });
    }
  });

  bgLayer.draw();
  layer.draw();
  guideLayer.draw();
  activeTransformer = transformer;
  activeKonvaById = konvaById;
  activeHostEl = hostEl;
  updateFloatingQuickActions(hostEl, doc, state);

  if (pendingInlineEditNodeId && state.selectedNodeId === pendingInlineEditNodeId) {
    const editId = pendingInlineEditNodeId;
    pendingInlineEditNodeId = null;
    const targetNode = panelNodes.find((n) => n.id === editId && n.type === "text");
    const targetKonva = konvaById.get(editId);
    if (targetNode && targetKonva && !targetNode.locked) {
      requestAnimationFrame(() => {
        if (activeStage === stage) {
          openInlineTextEditor(targetKonva, targetNode, stage, hostEl, transformer);
        }
      });
    }
  }
}

function addNodeAndSelect(nodeObj) {
  if (nodeObj?.type === "text") {
    pendingInlineEditNodeId = nodeObj.id;
  }
  store.mutateActiveProject((d) => {
    d.nodes.push(nodeObj);
  });
  store.setState({ selectedNodeId: nodeObj.id, selectedNodeIds: [nodeObj.id] });
}

function createShapeNode(kind, panel, xMm = 24, yMm = 30) {
  const spec = SHAPE_LIBRARY.find((s) => s.kind === kind) || SHAPE_LIBRARY[0];
  return {
    id: `shp-${Date.now()}-${Math.floor(Math.random() * 999)}`,
    type: "shape",
    panel,
    name: spec.label,
    shapeKind: kind === "card" ? "rect" : kind,
    xMm,
    yMm,
    widthMm: spec.w,
    heightMm: spec.h,
    fill: spec.fill,
    stroke: spec.stroke,
    strokeWidthMm: spec.stroke === "transparent" ? 0 : 0.4,
    cornerRadiusMm: spec.radius,
    rotation: 0,
    locked: false,
    visible: true,
    opacity: 1
  };
}

function mmToDisplayUnit(mm, unit, dpi = 300) {
  if (unit === "px") return Math.round((mm / 25.4) * dpi);
  if (unit === "cm") return roundTo(mm / 10, 2);
  if (unit === "in") return roundTo(mm / 25.4, 2);
  return roundTo(mm, 1);
}

function displayUnitToMm(val, unit, dpi = 300) {
  const num = Number(val) || 0;
  if (unit === "px") return roundTo((num / Math.max(36, dpi)) * 25.4, 2);
  if (unit === "cm") return roundTo(num * 10, 2);
  if (unit === "in") return roundTo(num * 25.4, 2);
  return roundTo(num, 2);
}

function openResizeModal(doc) {
  const modalRoot = document.getElementById("modal-root");
  if (!modalRoot) return;

  let curUnit = doc.displayUnit || "px";
  let curDpi = doc.dpi || 300;
  let curWmm = doc.widthMm || 120;
  let curHmm = doc.heightMm || 170;
  let aspectLocked = false;
  const baseRatio = curWmm / Math.max(1, curHmm);

  const presets = [
    { group: "Digital / Screen", label: "HD 1080p", w: 1920, h: 1080, unit: "px", dpi: 96 },
    { group: "Digital / Screen", label: "4K UHD", w: 3840, h: 2160, unit: "px", dpi: 300 },
    { group: "Digital / Screen", label: "Square Post", w: 1080, h: 1080, unit: "px", dpi: 150 },
    { group: "Digital / Screen", label: "Portrait 4:5", w: 1080, h: 1350, unit: "px", dpi: 150 },
    { group: "Digital / Screen", label: "Story / Reel", w: 1080, h: 1920, unit: "px", dpi: 150 },
    { group: "Print & Packaging", label: "Snack Pouch", w: 140, h: 190, unit: "mm", dpi: 300 },
    { group: "Print & Packaging", label: "Beverage Can", w: 160, h: 120, unit: "mm", dpi: 300 },
    { group: "Print & Packaging", label: "Dairy Carton", w: 150, h: 210, unit: "mm", dpi: 300 },
    { group: "Print & Packaging", label: "A4 Print", w: 210, h: 297, unit: "mm", dpi: 300 },
    { group: "Print & Packaging", label: "US Letter", w: 8.5, h: 11, unit: "in", dpi: 300 }
  ];

  modalRoot.innerHTML = `
    <div class="modal-backdrop" id="resize-backdrop">
      <div class="modal-panel" role="dialog" aria-modal="true" aria-label="Custom Canvas Size and Resolution">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <h2 style="margin:0;font-size:1.15rem;">Custom Size &amp; Resolution</h2>
          <button type="button" class="btn btn-outline btn-sm" id="close-resize">✕</button>
        </div>

        <div class="grid-3" style="gap:8px;align-items:end;">
          <div class="input-box">
            <label for="rz-w">Width (<span id="rz-unit-lbl-w">${curUnit}</span>)</label>
            <input id="rz-w" type="number" step="any" min="1" value="${mmToDisplayUnit(curWmm, curUnit, curDpi)}" />
          </div>
          <div class="input-box">
            <label for="rz-h">Height (<span id="rz-unit-lbl-h">${curUnit}</span>)</label>
            <input id="rz-h" type="number" step="any" min="1" value="${mmToDisplayUnit(curHmm, curUnit, curDpi)}" />
          </div>
          <div class="input-box">
            <label for="rz-unit">Units</label>
            <select id="rz-unit" style="background:transparent;border:none;color:var(--text);font-size:0.88rem;outline:none;">
              <option value="px" ${curUnit === "px" ? "selected" : ""}>Pixels (px)</option>
              <option value="mm" ${curUnit === "mm" ? "selected" : ""}>Millimeters (mm)</option>
              <option value="cm" ${curUnit === "cm" ? "selected" : ""}>Centimeters (cm)</option>
              <option value="in" ${curUnit === "in" ? "selected" : ""}>Inches (in)</option>
            </select>
          </div>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:6px;">
            <button type="button" class="btn btn-outline btn-sm" id="rz-swap" title="Swap Portrait / Landscape">⇄ Swap</button>
            <button type="button" class="btn btn-outline btn-sm" id="rz-lock" title="Lock aspect ratio">🔓 Aspect Free</button>
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            <span class="font-mono muted-text" style="font-size:0.72rem;">DPI:</span>
            ${[72, 96, 150, 300, 600].map((d) => `<button type="button" class="btn btn-outline btn-sm rz-dpi-chip ${curDpi === d ? "btn-primary" : ""}" data-rz-dpi="${d}">${d}</button>`).join("")}
            <input id="rz-dpi" type="number" min="36" max="1200" value="${curDpi}" style="width:62px;padding:4px 6px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--text);font-size:0.78rem;" title="Custom DPI" />
          </div>
        </div>

        <div id="rz-live-readout" class="card font-mono" style="background:var(--bg);padding:10px 12px;font-size:0.76rem;color:var(--muted);"></div>

        <label style="display:inline-flex;align-items:center;gap:8px;font-size:0.8rem;cursor:pointer;">
          <input type="checkbox" id="rz-scale-art" checked />
          <span>Scale existing artwork proportionally to fit new resolution</span>
        </label>

        <div>
          <div class="drawer-sublabel" style="margin-bottom:8px;">QUICK RESOLUTION PRESETS</div>
          <div class="grid-2" style="gap:6px;">
            ${presets.map((p, idx) => `
              <button type="button" class="preset-row" data-rz-preset="${idx}">
                <span>${esc(p.label)}</span>
                <span class="font-mono muted-text" style="font-size:0.68rem;">${p.w}×${p.h} ${p.unit}</span>
              </button>
            `).join("")}
          </div>
        </div>

        <div style="display:flex;justify-content:flex-end;gap:8px;">
          <button type="button" class="btn btn-outline btn-sm" id="rz-cancel">Cancel</button>
          <button type="button" class="btn btn-primary btn-sm" id="rz-apply">Apply Resolution</button>
        </div>
      </div>
    </div>
  `;

  const wInput = modalRoot.querySelector("#rz-w");
  const hInput = modalRoot.querySelector("#rz-h");
  const unitSel = modalRoot.querySelector("#rz-unit");
  const dpiInput = modalRoot.querySelector("#rz-dpi");
  const readout = modalRoot.querySelector("#rz-live-readout");
  const close = () => { modalRoot.innerHTML = ""; };

  const syncReadout = () => {
    curWmm = Math.max(10, Math.min(1200, displayUnitToMm(wInput.value, curUnit, curDpi)));
    curHmm = Math.max(10, Math.min(1200, displayUnitToMm(hInput.value, curUnit, curDpi)));
    const pxW = Math.round((curWmm / 25.4) * curDpi);
    const pxH = Math.round((curHmm / 25.4) * curDpi);
    if (readout) {
      readout.textContent = `Output: ${pxW} × ${pxH} px @ ${curDpi} DPI · Physical: ${roundTo(curWmm, 1)} × ${roundTo(curHmm, 1)} mm`;
    }
    modalRoot.querySelectorAll(".rz-dpi-chip").forEach((b) => {
      b.classList.toggle("btn-primary", Number(b.dataset.rzDpi) === curDpi);
    });
  };
  syncReadout();

  wInput?.addEventListener("input", () => {
    if (aspectLocked) {
      const newW = Number(wInput.value) || 1;
      hInput.value = String(curUnit === "px" ? Math.round(newW / baseRatio) : roundTo(newW / baseRatio, 2));
    }
    syncReadout();
  });
  hInput?.addEventListener("input", () => {
    if (aspectLocked) {
      const newH = Number(hInput.value) || 1;
      wInput.value = String(curUnit === "px" ? Math.round(newH * baseRatio) : roundTo(newH * baseRatio, 2));
    }
    syncReadout();
  });
  unitSel?.addEventListener("change", () => {
    curUnit = unitSel.value;
    modalRoot.querySelector("#rz-unit-lbl-w").textContent = curUnit;
    modalRoot.querySelector("#rz-unit-lbl-h").textContent = curUnit;
    wInput.value = String(mmToDisplayUnit(curWmm, curUnit, curDpi));
    hInput.value = String(mmToDisplayUnit(curHmm, curUnit, curDpi));
    syncReadout();
  });
  dpiInput?.addEventListener("input", () => {
    curDpi = Math.max(36, Math.min(1200, Number(dpiInput.value) || 300));
    if (curUnit === "px") {
      wInput.value = String(mmToDisplayUnit(curWmm, "px", curDpi));
      hInput.value = String(mmToDisplayUnit(curHmm, "px", curDpi));
    }
    syncReadout();
  });
  modalRoot.querySelectorAll("[data-rz-dpi]").forEach((btn) => {
    btn.addEventListener("click", () => {
      curDpi = Number(btn.dataset.rzDpi) || 300;
      dpiInput.value = String(curDpi);
      if (curUnit === "px") {
        wInput.value = String(mmToDisplayUnit(curWmm, "px", curDpi));
        hInput.value = String(mmToDisplayUnit(curHmm, "px", curDpi));
      }
      syncReadout();
    });
  });
  modalRoot.querySelector("#rz-swap")?.addEventListener("click", () => {
    const tmp = wInput.value;
    wInput.value = hInput.value;
    hInput.value = tmp;
    syncReadout();
  });
  modalRoot.querySelector("#rz-lock")?.addEventListener("click", (e) => {
    aspectLocked = !aspectLocked;
    e.currentTarget.textContent = aspectLocked ? "🔒 Aspect Locked" : "🔓 Aspect Free";
  });
  modalRoot.querySelectorAll("[data-rz-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const p = presets[Number(btn.dataset.rzPreset)];
      if (!p) return;
      curUnit = p.unit;
      curDpi = p.dpi;
      unitSel.value = curUnit;
      dpiInput.value = String(curDpi);
      modalRoot.querySelector("#rz-unit-lbl-w").textContent = curUnit;
      modalRoot.querySelector("#rz-unit-lbl-h").textContent = curUnit;
      wInput.value = String(p.w);
      hInput.value = String(p.h);
      syncReadout();
    });
  });

  modalRoot.querySelector("#rz-apply")?.addEventListener("click", () => {
    syncReadout();
    const scaleArtwork = Boolean(modalRoot.querySelector("#rz-scale-art")?.checked);
    close();
    store.resizeActiveDocument({
      widthMm: curWmm,
      heightMm: curHmm,
      dpi: curDpi,
      displayUnit: curUnit,
      scaleArtwork
    });
  });
  modalRoot.querySelector("#close-resize")?.addEventListener("click", close);
  modalRoot.querySelector("#rz-cancel")?.addEventListener("click", close);
  modalRoot.querySelector("#resize-backdrop")?.addEventListener("click", (e) => {
    if (e.target.id === "resize-backdrop") close();
  });
}

function openExportModal(doc, report) {
  const modalRoot = document.getElementById("modal-root");
  if (!modalRoot) return;
  const docName = getSafeDocName(doc);
  const docDpi = doc.dpi || 300;
  const pxW = Math.round((doc.widthMm / 25.4) * docDpi);
  const pxH = Math.round((doc.heightMm / 25.4) * docDpi);

  modalRoot.innerHTML = `
    <div class="modal-backdrop" id="export-backdrop">
      <div class="modal-panel" role="dialog" aria-modal="true" aria-label="Export Packaging & Audit Report">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <h2 style="margin:0;font-size:1.2rem;">Export Design &amp; Compliance Certificate</h2>
          <button type="button" class="btn btn-outline btn-sm" id="close-export">✕</button>
        </div>
        <div class="card" style="background:var(--bg);padding:14px;display:flex;justify-content:space-between;align-items:center;">
          <div>
            <div style="font-weight:700;">${esc(docName)}</div>
            <div class="font-mono muted-text" style="font-size:0.75rem;">${esc(COUNTRY_RULES[doc.country]?.shortLabel)} · ${pxW}×${pxH} px (${doc.widthMm}×${doc.heightMm} mm @ ${docDpi} DPI)</div>
          </div>
          <span class="${report.score === 100 ? "badge-pass" : "badge-fail"}">${report.score}/100</span>
        </div>
        <div class="input-box">
          <label for="export-dpi-select">Export Resolution (DPI)</label>
          <select id="export-dpi-select" style="background:transparent;border:none;color:var(--text);font-size:0.86rem;outline:none;">
            <option value="${docDpi}" selected>Document Native (${pxW}×${pxH} px · ${docDpi} DPI)</option>
            <option value="72">Web 72 DPI (${Math.round((doc.widthMm / 25.4) * 72)}×${Math.round((doc.heightMm / 25.4) * 72)} px)</option>
            <option value="150">Medium 150 DPI (${Math.round((doc.widthMm / 25.4) * 150)}×${Math.round((doc.heightMm / 25.4) * 150)} px)</option>
            <option value="300">Print 300 DPI (${Math.round((doc.widthMm / 25.4) * 300)}×${Math.round((doc.heightMm / 25.4) * 300)} px)</option>
            <option value="600">Ultra Press 600 DPI (${Math.round((doc.widthMm / 25.4) * 600)}×${Math.round((doc.heightMm / 25.4) * 600)} px)</option>
          </select>
        </div>
        <div style="display:flex;flex-direction:column;gap:10px;">
          <button type="button" class="btn btn-primary" id="dl-png">⬇ Download PNG at Selected Resolution</button>
          <button type="button" class="btn btn-outline" id="dl-jpg">⬇ Download JPG at Selected Resolution</button>
          <button type="button" class="btn btn-outline" id="dl-pdf">⬇ Download Print PDF (True Millimeters)</button>
          <button type="button" class="btn btn-outline" id="dl-project-json">⬇ Save Editable Project File (.json)</button>
          <button type="button" class="btn btn-outline" id="dl-audit">⬇ Download Compliance Audit Certificate (.json)</button>
        </div>
        <div id="export-status" class="font-mono muted-text" style="font-size:0.78rem;"></div>
      </div>
    </div>
  `;

  const computePixelRatio = () => {
    const targetDpi = Number(modalRoot.querySelector("#export-dpi-select")?.value) || docDpi;
    const zoom = store.state.zoom || 1;
    const targetPxW = (doc.widthMm / 25.4) * targetDpi;
    const stageW = Math.max(1, activeStage ? activeStage.width() : mmToPx(doc.widthMm) * zoom);
    return Math.min(8, Math.max(0.5, targetPxW / stageW));
  };

  modalRoot.querySelector("#close-export")?.addEventListener("click", () => { modalRoot.innerHTML = ""; });
  modalRoot.querySelector("#export-backdrop")?.addEventListener("click", (e) => {
    if (e.target.id === "export-backdrop") modalRoot.innerHTML = "";
  });

  modalRoot.querySelector("#dl-png")?.addEventListener("click", () => {
    if (!activeStage) return;
    const targetDpi = Number(modalRoot.querySelector("#export-dpi-select")?.value) || docDpi;
    const a = document.createElement("a");
    a.href = activeStage.toDataURL({ pixelRatio: computePixelRatio(), mimeType: "image/png" });
    a.download = `${doc.sku || "package"}-${store.state.activePanel}-${targetDpi}dpi.png`;
    a.click();
    modalRoot.querySelector("#export-status").textContent = `Exported PNG at ${targetDpi} DPI.`;
  });

  modalRoot.querySelector("#dl-jpg")?.addEventListener("click", () => {
    if (!activeStage) return;
    const targetDpi = Number(modalRoot.querySelector("#export-dpi-select")?.value) || docDpi;
    const a = document.createElement("a");
    a.href = activeStage.toDataURL({ pixelRatio: computePixelRatio(), mimeType: "image/jpeg", quality: 0.94 });
    a.download = `${doc.sku || "package"}-${store.state.activePanel}-${targetDpi}dpi.jpg`;
    a.click();
    modalRoot.querySelector("#export-status").textContent = `Exported JPG at ${targetDpi} DPI.`;
  });

  modalRoot.querySelector("#dl-pdf")?.addEventListener("click", async () => {
    if (!activeStage || !window.PDFLib) return;
    const targetDpi = Number(modalRoot.querySelector("#export-dpi-select")?.value) || docDpi;
    const pngDataUrl = activeStage.toDataURL({ pixelRatio: Math.min(4, computePixelRatio()) });
    const pdfDoc = await window.PDFLib.PDFDocument.create();
    const ptW = doc.widthMm * 2.83465;
    const ptH = doc.heightMm * 2.83465;
    const page = pdfDoc.addPage([ptW, ptH]);
    const pngBytes = await fetch(pngDataUrl).then((r) => r.arrayBuffer());
    const embedded = await pdfDoc.embedPng(pngBytes);
    page.drawImage(embedded, { x: 0, y: 0, width: ptW, height: ptH });
    const bytes = await pdfDoc.save();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
    a.download = `${doc.sku || "package"}-print-${targetDpi}dpi.pdf`;
    a.click();
    modalRoot.querySelector("#export-status").textContent = `Exported Print PDF at ${targetDpi} DPI.`;
  });

  modalRoot.querySelector("#dl-project-json")?.addEventListener("click", () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(doc, null, 2)], { type: "application/json" }));
    a.download = `${doc.sku || "everly-project"}.everly.json`;
    a.click();
    modalRoot.querySelector("#export-status").textContent = "Saved project JSON.";
  });

  modalRoot.querySelector("#dl-audit")?.addEventListener("click", () => {
    const cert = {
      exportedAt: new Date().toISOString(),
      productName: docName,
      jurisdiction: COUNTRY_RULES[doc.country]?.name,
      authority: COUNTRY_RULES[doc.country]?.authority,
      score: report.score,
      checksSummary: report.checksSummary,
      violations: report.violations
    };
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(cert, null, 2)], { type: "application/json" }));
    a.download = `${doc.sku || "package"}-compliance-audit.json`;
    a.click();
    modalRoot.querySelector("#export-status").textContent = "Exported Compliance Audit JSON.";
  });
}

function openQuickActionsPalette(doc) {
  const modalRoot = document.getElementById("modal-root");
  if (!modalRoot) return;
  const panel = store.state.activePanel;

  const commands = [
    { id: "text", icon: "Aa", label: "Add Heading Text", hint: "T", run: () => addNodeAndSelect({ id: `txt-${Date.now()}`, type: "text", panel, name: "Heading", text: "NEW HEADLINE", fontFamily: "Space Grotesk", fontSizePt: 18, fontWeight: "700", fill: "#08080A", align: "center", role: "brand", lineHeight: 1.2, xMm: 16, yMm: 22, widthMm: 86, heightMm: 14, rotation: 0, locked: false, visible: true, opacity: 1 }) },
    { id: "curved", icon: "◠", label: "Add Curved Seal Text", hint: "Curve", run: () => addNodeAndSelect({ id: `txt-${Date.now()}`, type: "text", panel, name: "Curved Seal", text: "LIMITED EDITION · CRAFTED FRESH", fontFamily: "Space Grotesk", fontSizePt: 11, fontWeight: "700", fill: "#08080A", align: "center", role: "decorative", curve: 58, lineHeight: 1.2, xMm: 20, yMm: 26, widthMm: 78, heightMm: 24, rotation: 0, locked: false, visible: true, opacity: 1 }) },
    { id: "rect", icon: "▭", label: "Add Rectangle", hint: "R", run: () => addNodeAndSelect(createShapeNode("rect", panel)) },
    { id: "circle", icon: "●", label: "Add Circle", hint: "C", run: () => addNodeAndSelect(createShapeNode("circle", panel)) },
    { id: "line", icon: "━", label: "Add Divider Line", hint: "L", run: () => addNodeAndSelect(createShapeNode("line", panel)) },
    { id: "star", icon: "★", label: "Add Starburst", hint: "Shape", run: () => addNodeAndSelect(createShapeNode("star", panel)) },
    { id: "nutrition", icon: "📊", label: "Insert Nutrition Facts Table", hint: "Block", run: () => addNodeAndSelect({ id: `nut-${Date.now()}`, type: "nutrition", panel, name: "Nutrition Facts Table", xMm: 12, yMm: 42, widthMm: 62, heightMm: 78, accentColor: "#0F172A", backgroundColor: "#FFFFFF", textColor: "#0F172A", rotation: 0, locked: false, visible: true, opacity: 1 }) },
    { id: "barcode", icon: "▮▯", label: "Insert EAN-13 Barcode", hint: "Block", run: () => addNodeAndSelect({ id: `bar-${Date.now()}`, type: "barcode", panel, name: "EAN-13 Barcode", value: "8901234567890", barColor: "#08080A", xMm: 14, yMm: Math.max(20, doc.heightMm - 36), widthMm: 44, heightMm: 24, rotation: 0, locked: false, visible: true, opacity: 1 }) },
    { id: "draw", icon: "✎", label: store.state.drawMode ? "Exit Freehand Draw Mode" : "Start Freehand Draw Mode", hint: "Draw", run: () => store.setState({ drawMode: !store.state.drawMode, activeDrawerTab: "draw", lastDrawerTab: "draw" }) },
    { id: "resize", icon: "⤢", label: "Custom Canvas Size & Resolution", hint: "DPI / px", run: () => openResizeModal(doc) },
    { id: "rulers", icon: "📏", label: store.state.showRulers ? "Hide Rulers & Guides" : "Show Rulers & Guides", hint: "Shift+R", run: () => store.setState({ showRulers: !store.state.showRulers }) },
    { id: "tidy", icon: "⊞", label: "Tidy Up Selected Elements", hint: "2+ items", run: () => store.tidyUpSelectedNodes() },
    { id: "shuffle", icon: "↻", label: "Shuffle Brand Palette Colors", hint: "Style", run: () => store.applyBrandPalette(store.state.lastPaletteId, true) },
    { id: "autofix", icon: "⚡", label: "1-Click Regulatory Auto-Fix", hint: "Audit", run: () => store.autoFixActive() },
    ...Object.values(BADGE_CATALOG).map((b) => ({
      id: `badge-${b.kind}`,
      icon: "🛡",
      label: `Add ${b.label}`,
      hint: b.countryHint,
      run: () => addNodeAndSelect({
        id: `badge-${Date.now()}`,
        type: "badge",
        panel,
        name: b.label,
        badgeKind: b.kind,
        licenseNumber: b.kind === "IN_FSSAI_LOGO" ? "10021022000148" : undefined,
        xMm: 12,
        yMm: 12,
        widthMm: b.defaultWidthMm,
        heightMm: b.defaultHeightMm,
        rotation: 0,
        locked: false,
        visible: true,
        opacity: 1
      })
    }))
  ];

  modalRoot.innerHTML = `
    <div class="qa-backdrop" id="qa-backdrop">
      <div class="qa-palette" role="dialog" aria-modal="true" aria-label="Magic Quick Actions">
        <div class="qa-input-row">
          <span class="font-mono muted-text" style="font-size:0.85rem;">/</span>
          <input id="qa-search-input" type="text" placeholder="Search actions, shapes, curved text, badges, rulers..." autocomplete="off" />
          <kbd class="qa-esc">Esc</kbd>
        </div>
        <div class="qa-list" id="qa-list"></div>
      </div>
    </div>
  `;

  let activeIdx = 0;
  let filtered = commands;
  const listEl = modalRoot.querySelector("#qa-list");
  const inputEl = modalRoot.querySelector("#qa-search-input");

  const close = () => { modalRoot.innerHTML = ""; };
  const renderList = () => {
    if (!listEl) return;
    if (filtered.length === 0) {
      listEl.innerHTML = `<div class="muted-text" style="padding:14px;text-align:center;font-size:0.8rem;">No matching actions</div>`;
      return;
    }
    listEl.innerHTML = filtered.slice(0, 10).map((cmd, idx) => `
      <button type="button" class="qa-item ${idx === activeIdx ? "active" : ""}" data-qa-idx="${idx}">
        <span class="qa-item-left"><span class="qa-ico">${cmd.icon}</span><span>${esc(cmd.label)}</span></span>
        <kbd>${esc(cmd.hint)}</kbd>
      </button>
    `).join("");
    listEl.querySelectorAll("[data-qa-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const chosen = filtered[Number(btn.dataset.qaIdx)];
        close();
        chosen?.run();
      });
    });
  };

  renderList();
  requestAnimationFrame(() => {
    if (inputEl) {
      inputEl.value = "";
      inputEl.focus();
    }
  });

  inputEl?.addEventListener("input", (e) => {
    const q = e.target.value.replace(/^\/+/, "").trim().toLowerCase();
    filtered = !q ? commands : commands.filter((c) => c.label.toLowerCase().includes(q) || c.hint.toLowerCase().includes(q));
    activeIdx = 0;
    renderList();
  });

  inputEl?.addEventListener("keydown", (e) => {
    const visibleCount = Math.min(10, filtered.length);
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "ArrowDown" && visibleCount > 0) {
      e.preventDefault();
      activeIdx = (activeIdx + 1) % visibleCount;
      renderList();
    } else if (e.key === "ArrowUp" && visibleCount > 0) {
      e.preventDefault();
      activeIdx = (activeIdx - 1 + visibleCount) % visibleCount;
      renderList();
    } else if (e.key === "Enter" && filtered[activeIdx]) {
      e.preventDefault();
      const chosen = filtered[activeIdx];
      close();
      chosen.run();
    }
  });

  modalRoot.querySelector("#qa-backdrop")?.addEventListener("click", (e) => {
    if (e.target.id === "qa-backdrop") close();
  });
}

function renderCollapsibleSection(id, title, isOpen, badgeText, bodyHtml, attrName = "data-inspector-sec") {
  return `
    <section class="accordion-panel ${isOpen ? "open" : "collapsed"}">
      <button type="button" class="accordion-trigger" ${attrName}="${esc(id)}" aria-expanded="${isOpen ? "true" : "false"}">
        <span class="accordion-title">${title}</span>
        <span class="accordion-right">
          ${badgeText ? `<span class="accordion-badge">${badgeText}</span>` : ""}
          <span class="accordion-chevron">${isOpen ? "▾" : "▸"}</span>
        </span>
      </button>
      ${isOpen ? `<div class="accordion-body">${bodyHtml}</div>` : ""}
    </section>
  `;
}

function renderLeftDrawer(doc, state) {
  if (!state.activeDrawerTab) return "";
  const ds = state.drawerSections;
  const searchQ = (state.elementSearch || "").trim().toLowerCase();

  let title = "Elements";
  let body = "";

  if (state.activeDrawerTab === "design") {
    title = "Size & Resolution";
    const curUnit = doc.displayUnit || "px";
    const curDpi = doc.dpi || 300;
    const dispW = mmToDisplayUnit(doc.widthMm, curUnit, curDpi);
    const dispH = mmToDisplayUnit(doc.heightMm, curUnit, curDpi);
    body = `
      <div class="drawer-block">
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <div class="drawer-sublabel">CUSTOM RESOLUTION (${esc(curUnit.toUpperCase())} · ${curDpi} DPI)</div>
          <button type="button" class="tb-ghost sm" id="btn-drawer-resize-modal">Full Picker</button>
        </div>
        <div class="grid-2" style="gap:8px;">
          <div class="input-box"><label for="doc-w">Width (${esc(curUnit)})</label><input id="doc-w" type="number" step="any" min="1" value="${dispW}" /></div>
          <div class="input-box"><label for="doc-h">Height (${esc(curUnit)})</label><input id="doc-h" type="number" step="any" min="1" value="${dispH}" /></div>
        </div>
        <div class="grid-2" style="gap:8px;">
          <div class="input-box">
            <label for="doc-unit">Unit</label>
            <select id="doc-unit" style="background:transparent;border:none;color:var(--text);font-size:0.82rem;outline:none;">
              <option value="px" ${curUnit === "px" ? "selected" : ""}>px</option>
              <option value="mm" ${curUnit === "mm" ? "selected" : ""}>mm</option>
              <option value="cm" ${curUnit === "cm" ? "selected" : ""}>cm</option>
              <option value="in" ${curUnit === "in" ? "selected" : ""}>in</option>
            </select>
          </div>
          <div class="input-box">
            <label for="doc-dpi">DPI</label>
            <input id="doc-dpi" type="number" min="36" max="1200" value="${curDpi}" />
          </div>
        </div>
      </div>
      <div class="drawer-block">
        <div class="drawer-sublabel">DIGITAL &amp; PACKAGING PRESETS</div>
        <div style="display:flex;flex-direction:column;gap:6px;">
          ${[
            ["HD 1080p", "1920×1080 px", 508, 285.8, "px", 96],
            ["Square 1080", "1080×1080 px", 182.9, 182.9, "px", 150],
            ["Snack Pouch", "140×190 mm", 140, 190, "mm", 300],
            ["Beverage Can", "160×120 mm", 160, 120, "mm", 300],
            ["Dairy Carton", "150×210 mm", 150, 210, "mm", 300],
            ["A4 Print", "210×297 mm", 210, 297, "mm", 300]
          ].map(([label, dim, w, h, u, d]) => `
            <button type="button" class="preset-row" data-preset-w="${w}" data-preset-h="${h}" data-preset-u="${u}" data-preset-dpi="${d}">
              <span>${label}</span>
              <span class="font-mono muted-text" style="font-size:0.7rem;">${dim}</span>
            </button>
          `).join("")}
        </div>
      </div>
      <div class="drawer-block">
        <div class="drawer-sublabel">SWITCH PROJECT TEMPLATE</div>
        <div style="display:flex;flex-direction:column;gap:6px;">
          ${state.projects.slice(0, 6).map((p) => `
            <button type="button" class="preset-row ${p.id === doc.id ? "active" : ""}" data-switch-project="${esc(p.id)}">
              <span>${esc(getSafeDocName(p))}</span>
              <span class="font-mono muted-text" style="font-size:0.68rem;">${esc(COUNTRY_RULES[p.country]?.flagCode || "")}</span>
            </button>
          `).join("")}
        </div>
      </div>
    `;
  } else if (state.activeDrawerTab === "elements") {
    title = "Elements";
    const shapes = SHAPE_LIBRARY.filter((s) => !searchQ || s.label.toLowerCase().includes(searchQ));
    const stickers = BUILTIN_STICKERS.filter((s) => !searchQ || s.label.toLowerCase().includes(searchQ));

    const shapesHtml = `
      <div class="element-grid">
        ${shapes.map((s) => `
          <button type="button" class="element-tile" draggable="true" data-drag-kind="shape" data-add-shape="${s.kind}" title="Click or drag ${esc(s.label)}">
            <span class="element-tile-icon" style="color:${s.fill === "#FFFFFF" ? "var(--text)" : s.fill};">${s.icon}</span>
            <span class="element-tile-label">${esc(s.label)}</span>
          </button>
        `).join("")}
      </div>
    `;

    const packagingHtml = `
      <div style="display:flex;flex-direction:column;gap:6px;">
        <button type="button" class="preset-row" id="btn-add-nutrition"><span>📊 Nutrition Facts Table</span><span class="font-mono">+</span></button>
        <button type="button" class="preset-row" id="btn-add-barcode"><span>▮▯ EAN-13 Retail Barcode</span><span class="font-mono">+</span></button>
      </div>
    `;

    const stickersHtml = `
      <div class="sticker-grid">
        ${stickers.map((st) => `
          <button type="button" class="sticker-tile" draggable="true" data-drag-kind="sticker" data-add-sticker="${esc(st.id)}" title="Click or drag ${esc(st.label)}">
            <img src="${esc(st.src)}" alt="${esc(st.label)}" />
            <span>${esc(st.label)}</span>
          </button>
        `).join("")}
      </div>
    `;

    body = `
      <div class="drawer-search">
        <input id="element-search-input" type="search" value="${esc(state.elementSearch || "")}" placeholder="Search shapes, seals, art..." />
      </div>
      ${renderCollapsibleSection("shapes", "Shapes & Lines", ds.shapes, String(shapes.length), shapesHtml, "data-drawer-sec")}
      ${renderCollapsibleSection("packaging", "Packaging Blocks", ds.packaging, "2", packagingHtml, "data-drawer-sec")}
      ${renderCollapsibleSection("stickers", "Stickers & Illustrations", ds.stickers, String(stickers.length), stickersHtml, "data-drawer-sec")}
    `;
  } else if (state.activeDrawerTab === "text") {
    title = "Text & Typography";
    const textPresetsHtml = `
      <div style="display:flex;flex-direction:column;gap:8px;">
        <button type="button" class="text-preset-btn heading" id="btn-add-heading">Add a heading</button>
        <button type="button" class="text-preset-btn subheading" id="btn-add-subheading">Add a subheading</button>
        <button type="button" class="text-preset-btn body" id="btn-add-body">Add a little bit of body text</button>
      </div>
    `;

    const regTextHtml = `
      <div style="display:flex;flex-direction:column;gap:6px;">
        <button type="button" class="preset-row" id="btn-add-netqty"><span>Net Quantity Declaration</span><span class="font-mono">+</span></button>
        <button type="button" class="preset-row" id="btn-add-allergen"><span>Bold Allergen Statement</span><span class="font-mono">+</span></button>
        <button type="button" class="preset-row" id="btn-add-mfg"><span>Manufacturer &amp; Care Info</span><span class="font-mono">+</span></button>
        <button type="button" class="preset-row" id="btn-add-mrp"><span>MRP, Batch &amp; Expiry Code</span><span class="font-mono">+</span></button>
      </div>
    `;

    const pairingsHtml = `
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${TYPOGRAPHY_PAIRINGS.map((p) => `
          <button type="button" class="card card-hover" style="padding:10px;text-align:left;" data-font-pair="${p.id}">
            <div style="font-weight:700;font-size:0.86rem;font-family:'${esc(p.headlineFont)}',sans-serif;">${esc(p.name)}</div>
            <div class="muted-text" style="font-size:0.7rem;margin-top:2px;">${esc(p.headlineFont)} + ${esc(p.bodyFont)}</div>
          </button>
        `).join("")}
      </div>
    `;

    body = `
      ${renderCollapsibleSection("textPresets", "Text Styles", ds.textPresets, "3", textPresetsHtml, "data-drawer-sec")}
      ${renderCollapsibleSection("regulatoryText", "Regulatory Blocks", ds.regulatoryText, "4", regTextHtml, "data-drawer-sec")}
      ${renderCollapsibleSection("fontPairings", "Font Pairings", ds.fontPairings, String(TYPOGRAPHY_PAIRINGS.length), pairingsHtml, "data-drawer-sec")}
    `;
  } else if (state.activeDrawerTab === "brand") {
    title = "Brand & Background";
    body = `
      <div class="drawer-block">
        <div class="drawer-sublabel">CANVAS BACKGROUND COLOR</div>
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;">
          <input id="canvas-bg-picker" type="color" value="${esc(doc.backgroundColor || "#FFFFFF")}" class="color-swatch-input" />
          <span class="font-mono muted-text" style="font-size:0.76rem;">${esc(doc.backgroundColor || "#FFFFFF")}</span>
        </div>
        <div class="swatch-row">
          ${QUICK_SWATCHES.map((hex) => `
            <button type="button" class="swatch-dot" data-bg-swatch="${hex}" style="background:${hex};" title="Set background ${hex}"></button>
          `).join("")}
        </div>
      </div>
      <div class="drawer-block">
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <div class="drawer-sublabel">BRAND PALETTES</div>
          <button type="button" class="tb-ghost sm" id="btn-shuffle-brand" title="Shuffle color roles">↻ Shuffle</button>
        </div>
        <p class="muted-text" style="margin:0;font-size:0.7rem;">Click a palette repeatedly to shuffle color roles.</p>
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${BRAND_COLOR_PALETTES.map((pal) => `
            <button type="button" class="card card-hover" style="padding:10px;text-align:left;" data-palette="${pal.id}">
              <div style="font-weight:700;font-size:0.82rem;">${esc(pal.name)}</div>
              <div style="display:flex;gap:6px;margin-top:6px;">
                <span style="width:20px;height:20px;border-radius:50%;background:${pal.background};border:1px solid var(--border);" title="Background"></span>
                <span style="width:20px;height:20px;border-radius:50%;background:${pal.accent};border:1px solid var(--border);" title="Accent"></span>
                <span style="width:20px;height:20px;border-radius:50%;background:${pal.primaryText};border:1px solid var(--border);" title="Primary Text"></span>
                <span style="width:20px;height:20px;border-radius:50%;background:${pal.badgeFill};border:1px solid var(--border);" title="Card Fill"></span>
              </div>
            </button>
          `).join("")}
        </div>
      </div>
    `;
  } else if (state.activeDrawerTab === "draw") {
    title = "Draw & Auto-Shape";
    body = `
      <button type="button" class="btn ${state.drawMode ? "btn-primary" : "btn-outline"} btn-sm" id="btn-toggle-drawmode" style="width:100%;">
        ${state.drawMode ? "✓ Drawing Active (Click to Exit)" : "✎ Start Freehand Drawing"}
      </button>
      <div class="drawer-block">
        <div class="drawer-sublabel">BRUSH TYPE</div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;">
          ${[
            ["pen", "✒ Pen"],
            ["marker", "🖍 Marker"],
            ["highlighter", "▬ Highlight"]
          ].map(([id, label]) => `
            <button type="button" class="preset-row ${state.drawTool === id ? "active" : ""}" style="justify-content:center;padding:8px 4px;font-size:0.72rem;" data-draw-tool="${id}">${label}</button>
          `).join("")}
        </div>
      </div>
      <div class="drawer-block">
        <div class="drawer-sublabel">INK COLOR</div>
        <div style="display:flex;align-items:center;gap:8px;">
          <input id="draw-color-picker" type="color" value="${esc(state.drawColor || "#08080A")}" class="color-swatch-input" />
          <span class="font-mono muted-text" style="font-size:0.74rem;">${esc(state.drawColor || "#08080A")}</span>
        </div>
        <div class="swatch-row">
          ${QUICK_SWATCHES.map((hex) => `<button type="button" class="swatch-dot" data-draw-swatch="${hex}" style="background:${hex};"></button>`).join("")}
        </div>
      </div>
      <div class="drawer-block">
        <div style="display:flex;justify-content:space-between;font-size:0.74rem;">
          <span class="drawer-sublabel">STROKE WIDTH</span>
          <span class="font-mono muted-text">${state.drawSizeMm} mm</span>
        </div>
        <input id="draw-size-slider" type="range" min="0.4" max="6" step="0.2" value="${state.drawSizeMm || 1.2}" style="width:100%;" />
      </div>
      <label class="preset-row" style="cursor:pointer;">
        <span>✨ Auto-Shape Snapping</span>
        <input id="chk-draw-autoshape" type="checkbox" ${state.drawAutoShape ? "checked" : ""} />
      </label>
      <p class="muted-text" style="margin:0;font-size:0.72rem;line-height:1.45;">
        Sketch directly on the packaging. With Auto-Shape on, rough lines, circles, and rectangles automatically snap into clean vectors.
      </p>
    `;
  } else if (state.activeDrawerTab === "uploads") {
    title = "Uploads";
    body = `
      <label class="upload-dropzone" for="upload-image-input">
        <div style="font-size:1.4rem;">☁</div>
        <div style="font-weight:700;font-size:0.84rem;">Upload Image</div>
        <div class="muted-text" style="font-size:0.72rem;">PNG, JPG, or WebP up to 5 MB</div>
        <input id="upload-image-input" type="file" accept="image/png,image/jpeg,image/webp" hidden />
      </label>
      <div id="upload-error" style="color:var(--rose);font-size:0.75rem;"></div>
      <div class="drawer-sublabel">YOUR UPLOADS (${state.uploadedAssets.length})</div>
      ${state.uploadedAssets.length === 0 ? `
        <p class="muted-text" style="font-size:0.78rem;margin:0;">Upload brand logos or product photos to place them on your packaging.</p>
      ` : `
        <div class="sticker-grid">
          ${state.uploadedAssets.map((a, idx) => `
            <button type="button" class="sticker-tile" data-add-upload="${idx}" title="Place ${esc(a.name)}">
              <img src="${esc(a.src)}" alt="${esc(a.name)}" />
              <span>${esc(a.name)}</span>
            </button>
          `).join("")}
        </div>
      `}
    `;
  } else if (state.activeDrawerTab === "badges") {
    title = "Regulatory Badges";
    body = `
      <p class="muted-text" style="margin:0;font-size:0.76rem;">Click or drag mandatory government marks onto <strong>${esc(state.activePanel)}</strong>.</p>
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${Object.values(BADGE_CATALOG).map((b) => `
          <button type="button" class="badge-tile" draggable="true" data-drag-kind="badge" data-add-badge="${b.kind}">
            <img src="${esc(getBadgeSvgDataUrl(b.kind))}" alt="${esc(b.label)}" class="badge-thumb" />
            <div style="min-width:0;flex:1;">
              <div style="font-weight:700;font-size:0.8rem;">${esc(b.label)}</div>
              <div class="muted-text" style="font-size:0.68rem;">${esc(b.countryHint)} · ${b.defaultWidthMm}×${b.defaultHeightMm}mm</div>
            </div>
            <span class="font-mono" style="font-size:0.74rem;">+</span>
          </button>
        `).join("")}
      </div>
    `;
  } else if (state.activeDrawerTab === "layers") {
    title = `Layers (${state.activePanel})`;
    const panelNodes = [...doc.nodes.filter((n) => n.panel === state.activePanel)].reverse();
    body = `
      <p class="muted-text" style="margin:0;font-size:0.74rem;">Top items render in front. Select, reorder, lock, hide, or delete layers.</p>
      <div class="layers-list">
        ${panelNodes.length === 0 ? `<div class="muted-text" style="font-size:0.8rem;">No layers on ${esc(state.activePanel)}.</div>` : panelNodes.map((n) => {
          const isSel = (state.selectedNodeIds || []).includes(n.id) || n.id === state.selectedNodeId;
          const icon = n.type === "text" ? "Aa" : n.type === "shape" ? "▢" : n.type === "image" ? "🖼" : n.type === "badge" ? "🛡" : n.type === "nutrition" ? "📊" : n.type === "drawing" ? "✎" : "▮";
          return `
            <div class="layer-row ${isSel ? "selected" : ""} ${n.visible ? "" : "hidden-layer"}" data-select-layer="${esc(n.id)}">
              <span class="layer-icon">${icon}</span>
              <span class="layer-name" title="${esc(n.name)}">${esc(n.name)}</span>
              <div class="layer-actions">
                <button type="button" data-layer-up="${esc(n.id)}" title="Bring Forward">↑</button>
                <button type="button" data-layer-down="${esc(n.id)}" title="Send Backward">↓</button>
                <button type="button" data-layer-vis="${esc(n.id)}" title="${n.visible ? "Hide" : "Show"}">${n.visible ? "👁" : "⊘"}</button>
                <button type="button" data-layer-lock="${esc(n.id)}" title="${n.locked ? "Unlock" : "Lock"}">${n.locked ? "🔒" : "🔓"}</button>
                <button type="button" class="danger" data-layer-del="${esc(n.id)}" title="Delete Layer" ${n.locked ? "disabled" : ""}>🗑</button>
              </div>
            </div>
          `;
        }).join("")}
      </div>
    `;
  } else if (state.activeDrawerTab === "ai") {
    title = "AI & Audit Tools";
    body = `
      <p class="muted-text" style="margin:0;font-size:0.78rem;">Ask about <strong>${esc(COUNTRY_RULES[doc.country]?.name)}</strong> packaging rules or test compliance automation.</p>
      <button type="button" class="btn btn-primary btn-sm" id="btn-drawer-autofix">⚡ 1-Click Auto-Fix Packaging</button>
      <button type="button" class="btn btn-outline btn-sm" id="btn-simulate-violation">🧪 Simulate Violations (Demo)</button>
      <div class="input-box">
        <label for="ai-query">Compliance Question</label>
        <input id="ai-query" type="text" placeholder="Check allergen bolding rules..." />
      </div>
      <button type="button" class="btn btn-outline btn-sm" id="btn-ask-ai">Ask AgentRouter AI</button>
      <div id="ai-reply" class="muted-text" style="font-size:0.78rem;line-height:1.45;"></div>
    `;
  }

  return `
    <div class="side-drawer" id="left-side-drawer">
      <div class="drawer-header">
        <strong>${esc(title)}</strong>
        <button type="button" class="icon-btn" id="close-drawer" title="Collapse left panel">‹</button>
      </div>
      <div class="drawer-scroll">${body}</div>
    </div>
  `;
}

function renderRightInspector(doc, state, report) {
  const sec = state.inspectorSections;
  const preview = analyzeDocumentPrintPreview(doc);
  const rule = COUNTRY_RULES[doc.country] || COUNTRY_RULES.IN_FSSAI;

  const violationsBody = report.violations.length > 0 ? `
    <button type="button" class="btn btn-primary btn-sm" id="btn-autofix" style="width:100%;">
      ⚡ 1-Click Auto-Fix All (${report.violations.length})
    </button>
    <div style="display:flex;flex-direction:column;gap:8px;margin-top:8px;">
      ${report.violations.map((v) => `
        <button type="button" class="violation-card ${v.severity}" data-focus-node="${esc(v.nodeId || "")}" data-focus-panel="${esc(v.panel || "")}">
          <div style="font-weight:700;font-size:0.8rem;text-align:left;">${esc(v.title)}</div>
          <div class="muted-text" style="font-size:0.73rem;text-align:left;">${esc(v.description)}</div>
          <div class="font-mono muted-text" style="font-size:0.66rem;text-align:left;">${esc(v.citation)}${v.nodeId ? " · Click to select →" : ""}</div>
        </button>
      `).join("")}
    </div>
  ` : `
    <div class="card" style="background:var(--bg);padding:12px;border-color:var(--emerald);">
      <div style="font-weight:700;color:var(--emerald);font-size:0.84rem;">✓ All Statutory Checks Passed</div>
      <p class="muted-text" style="margin:4px 0 0;font-size:0.75rem;">Typography floors, safe zones, mandatory marks, and allergens comply with ${esc(rule.name)}.</p>
    </div>
  `;

  const checklistBody = `
    <div style="display:flex;flex-direction:column;gap:6px;">
      ${report.checksSummary.map((chk) => `
        <div class="check-row">
          <span class="check-dot ${chk.passed ? "pass" : "fail"}">${chk.passed ? "✓" : "✕"}</span>
          <div style="min-width:0;flex:1;">
            <div style="font-weight:600;font-size:0.78rem;">${esc(chk.label)}</div>
            <div class="muted-text" style="font-size:0.68rem;">${esc(chk.detail)}</div>
          </div>
        </div>
      `).join("")}
    </div>
  `;

  const metadataBody = `
    <div style="display:flex;flex-direction:column;gap:8px;">
      <div class="input-box"><label for="meta-sku">SKU Code</label><input id="meta-sku" type="text" value="${esc(doc.sku || "")}" /></div>
      <div class="input-box"><label for="meta-allergens">Declared Allergens (comma-separated)</label><input id="meta-allergens" type="text" value="${esc((doc.declaredAllergens || []).join(", "))}" placeholder="Milk, Soy, Sesame" /></div>
      <div style="display:flex;gap:12px;font-size:0.78rem;">
        <label style="display:inline-flex;align-items:center;gap:5px;"><input id="meta-veg" type="checkbox" ${doc.isVegetarian ? "checked" : ""} /> Vegetarian</label>
        <label style="display:inline-flex;align-items:center;gap:5px;"><input id="meta-bev" type="checkbox" ${doc.isBeverage ? "checked" : ""} /> Beverage</label>
      </div>
    </div>
  `;

  const nut = doc.nutrition || {};
  const nutritionBody = `
    <div style="display:flex;flex-direction:column;gap:8px;">
      <div class="input-box"><label for="nut-serving">Serving Label</label><input id="nut-serving" type="text" value="${esc(nut.servingLabel || "30g (1 Serving)")}" /></div>
      <div class="grid-2" style="gap:6px;">
        <div class="input-box"><label for="nut-kcal">Energy (kcal)</label><input id="nut-kcal" type="number" step="1" value="${nut.energyKcal ?? 150}" /></div>
        <div class="input-box"><label for="nut-protein">Protein (g)</label><input id="nut-protein" type="number" step="0.1" value="${nut.proteinG ?? 2}" /></div>
        <div class="input-box"><label for="nut-fat">Total Fat (g)</label><input id="nut-fat" type="number" step="0.1" value="${nut.totalFatG ?? 5}" /></div>
        <div class="input-box"><label for="nut-satfat">Sat. Fat (g)</label><input id="nut-satfat" type="number" step="0.1" value="${nut.saturatedFatG ?? 1.5}" /></div>
        <div class="input-box"><label for="nut-carbs">Carbs (g)</label><input id="nut-carbs" type="number" step="0.1" value="${nut.carbohydrateG ?? 20}" /></div>
        <div class="input-box"><label for="nut-sugars">Sugars (g)</label><input id="nut-sugars" type="number" step="0.1" value="${nut.totalSugarsG ?? 2}" /></div>
        <div class="input-box"><label for="nut-sodium">Sodium (mg)</label><input id="nut-sodium" type="number" step="1" value="${nut.sodiumMg ?? 180}" /></div>
      </div>
    </div>
  `;

  const preflightBody = `
    <div style="display:flex;flex-direction:column;gap:8px;font-size:0.76rem;">
      <div class="font-mono muted-text">300 DPI Trim: ${preview.trimWidthPx300}×${preview.trimHeightPx300} px</div>
      <div class="font-mono muted-text">Profile: ${esc(preview.colorProfile)}</div>
      <div class="font-mono ${preview.peakTac > 300 ? "" : "muted-text"}" style="${preview.peakTac > 300 ? "color:var(--amber);" : ""}">
        Peak Ink TAC: ${preview.peakTac}% (Limit 300%)
      </div>
      <div class="swatch-row">
        ${preview.swatches.slice(0, 10).map((s) => `
          <span class="swatch-dot" style="background:${s.cmykHex};cursor:default;" title="${esc(s.label)}: C${s.c} M${s.m} Y${s.y} K${s.k} (TAC ${s.tac}%)"></span>
        `).join("")}
      </div>
    </div>
  `;

  return `
    <aside class="right-inspector ${state.rightInspectorOpen ? "open" : "collapsed"}" id="right-inspector" aria-label="Compliance Inspector">
      <div class="inspector-header">
        <div style="display:flex;align-items:center;gap:8px;min-width:0;">
          <strong>Regulatory Inspector</strong>
          <span class="${report.score === 100 ? "badge-pass" : "badge-fail"}">${report.score}/100</span>
        </div>
        <button type="button" class="icon-btn" id="btn-collapse-inspector" title="Collapse Regulatory Inspector">›</button>
      </div>
      <div class="inspector-meta font-mono muted-text">
        ${esc(rule.authority)} · ${esc(rule.regulationCitation)}
      </div>
      <div class="inspector-scroll">
        ${renderCollapsibleSection("violations", "Issues & Auto-Fix", sec.violations, report.violations.length > 0 ? String(report.violations.length) : "OK", violationsBody)}
        ${renderCollapsibleSection("checklist", "Statutory Checklist", sec.checklist, `${report.passedChecks}/${report.totalChecks}`, checklistBody)}
        ${renderCollapsibleSection("metadata", "Product & Allergens", sec.metadata, "", metadataBody)}
        ${renderCollapsibleSection("nutrition", "Nutrition Facts Data", sec.nutrition, "", nutritionBody)}
        ${renderCollapsibleSection("preflight", "Print Pre-Flight (CMYK)", sec.preflight, `${preview.peakTac}%`, preflightBody)}
      </div>
    </aside>
  `;
}

function renderContextualToolbar(doc, state, selectedNode) {
  const alignDropdown = `
    <div class="toolbar-dropdown-wrap">
      <button type="button" class="tb-ghost" id="btn-align-menu" title="Position & Align">Position ▾</button>
      <div class="toolbar-dropdown" id="align-dropdown">
        <div class="ctx-header">Align to Page</div>
        <div class="align-grid">
          <button type="button" data-align="left">⇤ Left</button>
          <button type="button" data-align="center">↔ Center</button>
          <button type="button" data-align="right">⇥ Right</button>
          <button type="button" data-align="top">⤒ Top</button>
          <button type="button" data-align="middle">↕ Middle</button>
          <button type="button" data-align="bottom">⤓ Bottom</button>
        </div>
        <div class="ctx-sep"></div>
        <div class="ctx-header">Layer Order</div>
        <div class="align-grid">
          <button type="button" data-order="front">⤒ Front</button>
          <button type="button" data-order="forward">↑ Forward</button>
          <button type="button" data-order="backward">↓ Back</button>
          <button type="button" data-order="back">⤓ Bottom</button>
        </div>
      </div>
    </div>
  `;

  const selectedIds = state.selectedNodeIds?.length ? state.selectedNodeIds : (selectedNode ? [selectedNode.id] : []);

  if (state.drawMode) {
    return `
      <div class="floating-pill-wrap">
        <div class="floating-toolbar minimal">
          <span style="font-size:0.74rem;font-weight:700;padding:0 6px;">✎ Draw Mode</span>
          <span class="tb-sep"></span>
          <input id="tb-draw-color" type="color" value="${esc(state.drawColor || "#08080A")}" class="color-swatch-input sm" title="Ink color" />
          <span class="font-mono muted-text" style="font-size:0.7rem;">${state.drawSizeMm}mm</span>
          <button type="button" class="tb-ghost ${state.drawAutoShape ? "active" : ""}" id="tb-draw-autoshape">Auto-Shape</button>
          <button type="button" class="btn btn-primary btn-sm" id="tb-exit-draw">Done</button>
        </div>
      </div>
    `;
  }

  if (state.copiedStyle) {
    return `
      <div class="floating-pill-wrap">
        <div class="floating-toolbar minimal">
          <span style="font-size:0.74rem;font-weight:700;padding:0 6px;">🖌 Click an element to apply copied style</span>
          <button type="button" class="tb-ghost" id="tb-cancel-copystyle">Cancel</button>
        </div>
      </div>
    `;
  }

  if (selectedIds.length >= 2) {
    const selectedNodes = doc.nodes.filter((n) => selectedIds.includes(n.id));
    const isGrouped = selectedNodes.length > 0 && selectedNodes.every((n) => n.groupId && n.groupId === selectedNodes[0].groupId);
    return `
      <div class="floating-pill-wrap">
        <div class="floating-toolbar active-selection">
          <span class="font-mono" style="font-size:0.74rem;font-weight:700;padding:0 6px;">${selectedIds.length} selected</span>
          <span class="tb-sep"></span>
          ${isGrouped
            ? `<button type="button" class="tb-ghost" id="btn-ungroup-nodes" title="Ungroup (Ctrl+Shift+G)">Ungroup</button>`
            : `<button type="button" class="tb-ghost" id="btn-group-nodes" title="Group (Ctrl+G)">Group</button>`
          }
          <button type="button" class="tb-ghost" id="btn-tidy-up" title="Auto-space and align selected elements">⊞ Tidy Up</button>
          <span class="tb-sep"></span>
          <button type="button" class="tb-danger" id="btn-delete-node" title="Delete selected (Del)">🗑 Delete (${selectedIds.length})</button>
        </div>
      </div>
    `;
  }

  if (!selectedNode) {
    return `
      <div class="floating-pill-wrap">
        <div class="floating-toolbar minimal">
          <label class="tb-color-label" title="Canvas background color">
            <input id="tb-bg-color" type="color" value="${esc(doc.backgroundColor || "#FFFFFF")}" class="color-swatch-input sm" />
            <span>Canvas</span>
          </label>
          <span class="tb-sep"></span>
          <button type="button" class="tb-ghost" id="tb-quick-text" title="Add Text (T)">+ Text</button>
          <button type="button" class="tb-ghost" id="tb-quick-shape" title="Add Shape (R)">+ Shape</button>
          <button type="button" class="tb-ghost" id="tb-quick-upload">+ Image</button>
          <span class="tb-sep"></span>
          <button type="button" class="tb-ghost" id="tb-open-magic" title="Magic Quick Actions (/)">/ Actions</button>
        </div>
      </div>
    `;
  }

  let specificControls = "";
  if (selectedNode.type === "text") {
    const curEff = selectedNode.textEffect || (selectedNode.shadowEnabled ? "shadow" : "none");
    const curCurve = Number(selectedNode.curve) || 0;
    specificControls = `
      <select id="node-font" class="tb-select" title="Font family">
        ${PACKAGING_FONTS.map((f) => `<option value="${esc(f.family)}" ${selectedNode.fontFamily === f.family ? "selected" : ""}>${esc(f.family)}</option>`).join("")}
      </select>
      <div class="tb-stepper">
        <button type="button" id="btn-pt-dec" title="Decrease font size">−</button>
        <input id="node-pt" type="number" min="4" max="96" step="0.5" value="${selectedNode.fontSizePt}" title="Font size (pt)" />
        <button type="button" id="btn-pt-inc" title="Increase font size">+</button>
      </div>
      <input id="node-color" type="color" value="${esc(selectedNode.fill || "#08080A")}" title="Text color" class="color-swatch-input sm" />
      <button type="button" class="tb-icon-btn ${selectedNode.fontWeight === "700" || selectedNode.fontWeight === "600" ? "active" : ""}" id="btn-toggle-bold" title="Bold"><strong>B</strong></button>
      <button type="button" class="tb-icon-btn ${selectedNode.fontStyle === "italic" ? "active" : ""}" id="btn-toggle-italic" title="Italic"><em>I</em></button>
      <button type="button" class="tb-icon-btn ${selectedNode.underline ? "active" : ""}" id="btn-toggle-underline" title="Underline"><u>U</u></button>
      <button type="button" class="tb-icon-btn ${selectedNode.uppercase ? "active" : ""}" id="btn-toggle-upper" title="Uppercase">AA</button>
      <div class="toolbar-dropdown-wrap" id="effects-menu-wrap">
        <button type="button" class="tb-ghost ${(curEff !== "none" || Math.abs(curCurve) >= 2) ? "active" : ""}" id="btn-effects-menu" title="Text Effects & Curved Text">Effects ▾</button>
        <div class="toolbar-dropdown wide-popover" id="effects-dropdown">
          <div class="ctx-header">Text Effects</div>
          <div class="popover-chip-grid">
            ${TEXT_EFFECTS.map((ef) => `<button type="button" class="pop-chip ${curEff === ef.id ? "active" : ""}" data-text-effect="${ef.id}">${esc(ef.label)}</button>`).join("")}
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;padding:6px 4px 2px;">
            <span class="muted-text" style="font-size:0.7rem;">Effect Color</span>
            <input id="node-effect-color" type="color" value="${esc(selectedNode.effectColor || "#0F172A")}" class="color-swatch-input sm" />
          </div>
          <div class="ctx-sep"></div>
          <div class="ctx-header">Curved Text (${curCurve}°)</div>
          <div style="display:flex;align-items:center;gap:8px;padding:2px 4px 4px;">
            <input id="node-curve-slider" type="range" min="-100" max="100" step="2" value="${curCurve}" style="flex:1;" />
            <button type="button" class="tb-ghost sm" id="btn-reset-curve">0</button>
          </div>
        </div>
      </div>
      <select id="node-align-text" class="tb-select sm" title="Text alignment">
        <option value="left" ${selectedNode.align === "left" ? "selected" : ""}>Left</option>
        <option value="center" ${selectedNode.align === "center" ? "selected" : ""}>Center</option>
        <option value="right" ${selectedNode.align === "right" ? "selected" : ""}>Right</option>
      </select>
      <button type="button" class="tb-ghost" id="btn-inline-edit-text" title="Edit text directly on canvas (Enter)">✎ Edit Text</button>
    `;
  } else if (selectedNode.type === "shape") {
    specificControls = `
      <label class="tb-color-label"><span>Fill</span><input id="node-color" type="color" value="${esc(selectedNode.fill && selectedNode.fill !== "transparent" ? selectedNode.fill : "#F5F2F7")}" class="color-swatch-input sm" /></label>
      <label class="tb-color-label"><span>Border</span><input id="node-stroke-color" type="color" value="${esc(selectedNode.stroke && selectedNode.stroke !== "transparent" ? selectedNode.stroke : "#08080A")}" class="color-swatch-input sm" /></label>
      <label class="tb-color-label"><span>W</span><input id="node-stroke-w" type="number" min="0" max="10" step="0.2" value="${selectedNode.strokeWidthMm || 0}" class="tb-num-input" /></label>
      ${selectedNode.shapeKind === "rect" || selectedNode.shapeKind === "pill" ? `
        <label class="tb-color-label"><span>R</span><input id="node-radius" type="number" min="0" max="50" value="${selectedNode.cornerRadiusMm || 0}" class="tb-num-input" title="Corner radius (mm)" /></label>
      ` : ""}
    `;
  } else if (selectedNode.type === "drawing") {
    specificControls = `
      <label class="tb-color-label"><span>Ink</span><input id="node-stroke-color" type="color" value="${esc(selectedNode.stroke || "#08080A")}" class="color-swatch-input sm" /></label>
      <label class="tb-color-label"><span>W</span><input id="node-stroke-w" type="number" min="0.4" max="10" step="0.2" value="${selectedNode.strokeWidthMm || 1.2}" class="tb-num-input" /></label>
    `;
  } else if (selectedNode.type === "image") {
    const curFrame = selectedNode.frameKind || "none";
    const pf = selectedNode.photoFilter || { id: "none", brightness: 100, contrast: 100, saturate: 100 };
    specificControls = `
      <div class="toolbar-dropdown-wrap" id="frame-menu-wrap">
        <button type="button" class="tb-ghost ${(curFrame !== "none" || pf.id !== "none") ? "active" : ""}" id="btn-frame-menu" title="Photo Frames & Filters">Frame &amp; Filter ▾</button>
        <div class="toolbar-dropdown wide-popover" id="frame-dropdown">
          <div class="ctx-header">Photo Frame</div>
          <div class="popover-chip-grid">
            ${PHOTO_FRAMES.map((fr) => `<button type="button" class="pop-chip ${curFrame === fr.id ? "active" : ""}" data-photo-frame="${fr.id}">${fr.icon} ${esc(fr.label)}</button>`).join("")}
          </div>
          <div class="ctx-sep"></div>
          <div class="ctx-header">Filter Presets</div>
          <div class="popover-chip-grid">
            ${PHOTO_FILTER_PRESETS.map((pr) => `<button type="button" class="pop-chip ${pf.id === pr.id ? "active" : ""}" data-photo-preset="${pr.id}">${esc(pr.label)}</button>`).join("")}
          </div>
          <div class="ctx-sep"></div>
          <div class="slider-mini-row"><span>Brightness</span><input id="pf-bright" type="range" min="60" max="150" value="${pf.brightness ?? 100}" /></div>
          <div class="slider-mini-row"><span>Contrast</span><input id="pf-contrast" type="range" min="60" max="160" value="${pf.contrast ?? 100}" /></div>
          <div class="slider-mini-row"><span>Saturation</span><input id="pf-sat" type="range" min="0" max="180" value="${pf.saturate ?? 100}" /></div>
        </div>
      </div>
      <button type="button" class="tb-ghost" id="btn-flip-x" title="Flip Horizontal">⇄ Flip H</button>
      <button type="button" class="tb-ghost" id="btn-flip-y" title="Flip Vertical">⇅ Flip V</button>
    `;
  } else if (selectedNode.type === "barcode") {
    specificControls = `
      <input id="node-barcode-val" type="text" value="${esc(selectedNode.value || selectedNode.barcodeValue || "8901234567890")}" class="tb-text-input" title="Barcode Digits" />
      <label class="tb-color-label"><span>Ink</span><input id="node-barcode-color" type="color" value="${esc(selectedNode.barColor || "#08080A")}" class="color-swatch-input sm" /></label>
    `;
  } else if (selectedNode.type === "nutrition") {
    specificControls = `
      <label class="tb-color-label"><span>Header</span><input id="node-nut-accent" type="color" value="${esc(selectedNode.accentColor || "#08080A")}" class="color-swatch-input sm" /></label>
      <button type="button" class="tb-ghost" id="btn-edit-nutrition-data">Edit Values</button>
    `;
  } else if (selectedNode.type === "badge" && selectedNode.badgeKind === "IN_FSSAI_LOGO") {
    specificControls = `
      <input id="node-license-val" type="text" value="${esc(selectedNode.licenseNumber || "10021022000148")}" class="tb-text-input" placeholder="14-digit FSSAI Lic." />
    `;
  }

  return `
    <div class="floating-pill-wrap">
      <div class="floating-toolbar active-selection">
        ${specificControls}
        <span class="tb-sep"></span>
        <label class="tb-opacity" title="Opacity">
          <span>${Math.round((selectedNode.opacity ?? 1) * 100)}%</span>
          <input id="node-opacity" type="range" min="10" max="100" value="${Math.round((selectedNode.opacity ?? 1) * 100)}" />
        </label>
        ${alignDropdown}
        <button type="button" class="tb-ghost" id="btn-copy-style" title="Copy Style (Format Painter)">🖌</button>
        <button type="button" class="tb-icon-btn ${selectedNode.locked ? "active" : ""}" id="btn-lock-node" title="${selectedNode.locked ? "Unlock" : "Lock"}">${selectedNode.locked ? "🔒" : "🔓"}</button>
        <button type="button" class="tb-ghost" id="btn-duplicate-node" title="Duplicate (Ctrl+D)">⧉</button>
        <button type="button" class="tb-danger" id="btn-delete-node" title="Delete (Del)" ${selectedNode.locked ? "disabled" : ""}>🗑 Delete</button>
      </div>
    </div>
  `;
}

export function renderEditor(root, doc) {
  const state = store.state;
  const docName = getSafeDocName(doc);
  const report = validatePackageDocument(doc);
  const selectedNode = doc.nodes.find((n) => n.id === state.selectedNodeId) || null;
  const areaCm2 = roundTo(pdpAreaCm2(doc.widthMm, doc.heightMm), 1);

  if (!keyListenerBound) {
    keyListenerBound = true;
    window.addEventListener("keydown", (e) => {
      if (!store.getActiveProject()) return;
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      const key = e.key.toLowerCase();
      if ((e.metaKey || e.ctrlKey) && key === "z") {
        e.preventDefault();
        if (e.shiftKey) store.redo();
        else store.undo();
      } else if ((e.metaKey || e.ctrlKey) && key === "y") {
        e.preventDefault();
        store.redo();
      } else if ((e.metaKey || e.ctrlKey) && key === "c" && store.state.selectedNodeId) {
        e.preventDefault();
        store.copySelectedNode();
      } else if ((e.metaKey || e.ctrlKey) && key === "v" && store.state.clipboardNode) {
        e.preventDefault();
        store.pasteClipboardNode();
      } else if ((e.metaKey || e.ctrlKey) && key === "d" && store.state.selectedNodeId) {
        e.preventDefault();
        store.duplicateNodeById(store.state.selectedNodeId);
      } else if ((e.key === "Enter" || e.key === "F2") && !e.ctrlKey && !e.metaKey && !e.altKey && store.state.selectedNodeId) {
        const activeDoc = store.getActiveProject();
        const sel = activeDoc?.nodes?.find((n) => n.id === store.state.selectedNodeId && n.type === "text" && !n.locked);
        if (sel) {
          e.preventDefault();
          e.stopPropagation();
          const targetId = sel.id;
          requestAnimationFrame(() => triggerInlineEditForNode(targetId));
        }
      } else if ((e.key === "Delete" || e.key === "Backspace") && store.state.selectedNodeId) {
        e.preventDefault();
        store.deleteSelectedNode();
      } else if ((e.metaKey || e.ctrlKey) && key === "0") {
        e.preventDefault();
        const activeDoc = store.getActiveProject();
        const vp = document.getElementById("canvas-viewport");
        if (activeDoc) {
          const fit = computeFitZoom(activeDoc.widthMm, activeDoc.heightMm, vp?.clientWidth || 860, vp?.clientHeight || 620);
          store.setState({ zoom: fit, panX: 0, panY: 0 });
        }
      } else if (e.key === "/" || ((e.metaKey || e.ctrlKey) && (key === "k" || key === "e"))) {
        e.preventDefault();
        const activeDoc = store.getActiveProject();
        if (activeDoc) openQuickActionsPalette(activeDoc);
      } else if ((e.metaKey || e.ctrlKey) && key === "g") {
        e.preventDefault();
        if (e.shiftKey) store.ungroupSelectedNodes();
        else store.groupSelectedNodes();
      } else if (e.shiftKey && key === "r" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        store.setState({ showRulers: !store.state.showRulers });
      } else if (!e.ctrlKey && !e.metaKey && !e.altKey && !store.state.drawMode && ["t", "r", "c", "l"].includes(key)) {
        e.preventDefault();
        const panel = store.state.activePanel;
        if (key === "t") {
          addNodeAndSelect({ id: `txt-${Date.now()}`, type: "text", panel, name: "Text Box", text: "Double-click to edit", fontFamily: "Figtree", fontSizePt: 14, fontWeight: "600", fill: "#08080A", align: "center", role: "decorative", lineHeight: 1.25, xMm: 16, yMm: 42, widthMm: 86, heightMm: 14, rotation: 0, locked: false, visible: true, opacity: 1 });
          store.showToast("Added Text (T)");
        } else if (key === "r") {
          addNodeAndSelect(createShapeNode("rect", panel));
          store.showToast("Added Rectangle (R)");
        } else if (key === "c") {
          addNodeAndSelect(createShapeNode("circle", panel));
          store.showToast("Added Circle (C)");
        } else if (key === "l") {
          addNodeAndSelect(createShapeNode("line", panel));
          store.showToast("Added Line (L)");
        }
      } else if (e.code === "Space" && !spacePanHeld) {
        e.preventDefault();
        spacePanHeld = true;
        document.getElementById("canvas-viewport")?.classList.add("space-pan");
      } else if (e.key === "Escape") {
        closeTransientMenus();
        if (store.state.drawMode) store.setState({ drawMode: false });
        else if (store.state.copiedStyle) store.setState({ copiedStyle: null });
        else if (store.state.selectedNodeId) store.setState({ selectedNodeId: null, selectedNodeIds: [] });
      } else if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key) && store.state.selectedNodeId) {
        e.preventDefault();
        const step = e.shiftKey ? 5 : 1;
        store.mutateActiveProject((d) => {
          const target = d.nodes.find((n) => n.id === store.state.selectedNodeId);
          if (!target || target.locked) return;
          if (e.key === "ArrowUp") target.yMm = roundTo(target.yMm - step, 1);
          if (e.key === "ArrowDown") target.yMm = roundTo(target.yMm + step, 1);
          if (e.key === "ArrowLeft") target.xMm = roundTo(target.xMm - step, 1);
          if (e.key === "ArrowRight") target.xMm = roundTo(target.xMm + step, 1);
        });
      }
    });

    window.addEventListener("keyup", (e) => {
      if (e.code === "Space" && spacePanHeld) {
        spacePanHeld = false;
        document.getElementById("canvas-viewport")?.classList.remove("space-pan");
      }
    });

    window.addEventListener("click", (e) => {
      if (contextMenuOpen && !e.target.closest("#canvas-context-menu")) {
        closeTransientMenus();
      }
      if (fileMenuOpen && !e.target.closest("#file-menu-wrap")) {
        fileMenuOpen = false;
        document.getElementById("file-dropdown")?.classList.remove("open");
      }
      if (alignMenuOpen && !e.target.closest(".toolbar-dropdown-wrap")) {
        alignMenuOpen = false;
        document.getElementById("align-dropdown")?.classList.remove("open");
      }
      if (effectsMenuOpen && !e.target.closest("#effects-menu-wrap")) {
        effectsMenuOpen = false;
        document.getElementById("effects-dropdown")?.classList.remove("open");
      }
      if (frameMenuOpen && !e.target.closest("#frame-menu-wrap")) {
        frameMenuOpen = false;
        document.getElementById("frame-dropdown")?.classList.remove("open");
      }
    });
  }

  const countryOpts = COUNTRY_LIST.map(
    (c) => `<option value="${c.code}" ${doc.country === c.code ? "selected" : ""}>${esc(c.flagCode)} · ${esc(c.name)}</option>`
  ).join("");

  const user = state.userProfile;
  const userAvatarHtml = user?.photoURL
    ? `<img src="${esc(user.photoURL)}" alt="" class="user-avatar" referrerpolicy="no-referrer" />`
    : `<span class="user-avatar-fallback">${esc((user?.displayName || "U").slice(0, 1).toUpperCase())}</span>`;

  root.innerHTML = `
    <div class="editor-shell">
      <header class="editor-topbar">
        <div class="topbar-group">
          <button type="button" class="ghost-btn" id="btn-back-home" title="Back to Home">←</button>
          <div class="toolbar-dropdown-wrap" id="file-menu-wrap">
            <button type="button" class="ghost-btn" id="btn-file-menu">File</button>
            <div class="toolbar-dropdown" id="file-dropdown">
              <button type="button" id="file-new">✦ New Blank Packaging</button>
              <button type="button" id="file-resize">⤢ Resize &amp; Custom Resolution</button>
              <label class="dropdown-file-label">⬆ Import Project JSON<input id="file-import-json" type="file" accept="application/json,.json" hidden /></label>
              <button type="button" id="file-export-json">⬇ Save Project JSON</button>
              <div class="ctx-sep"></div>
              <button type="button" id="file-autofix">⚡ 1-Click Auto-Fix All</button>
              <button type="button" id="file-sim-violation">🧪 Simulate Violations</button>
            </div>
          </div>
          <button type="button" class="ghost-btn" id="btn-open-resize" title="Custom canvas size &amp; DPI resolution">Resize</button>

          <span class="tb-sep"></span>

          <div class="history-pill-group">
            <button type="button" class="ghost-btn history-btn" id="btn-undo" title="Undo (Ctrl+Z)" ${state.past.length === 0 ? "disabled" : ""}>
              ↶${state.past.length > 0 ? `<span class="history-count">${state.past.length}</span>` : ""}
            </button>
            <button type="button" class="ghost-btn history-btn" id="btn-redo" title="Redo (Ctrl+Y)" ${state.future.length === 0 ? "disabled" : ""}>
              ↷${state.future.length > 0 ? `<span class="history-count">${state.future.length}</span>` : ""}
            </button>
          </div>

          <input id="doc-title-input" class="doc-title-input" type="text" value="${esc(docName)}" title="${doc.widthMm}×${doc.heightMm}mm (${areaCm2} cm²)" aria-label="Project title" />
        </div>

        <div class="topbar-center">
          <div class="seg-control compact">
            <button type="button" class="seg-btn ${state.activePanel === "PDP" ? "active" : ""}" data-panel="PDP">Front</button>
            <button type="button" class="seg-btn ${state.activePanel === "BACK" ? "active" : ""}" data-panel="BACK">Back</button>
          </div>
        </div>

        <div class="topbar-group">
          <select id="select-country" class="ghost-select" aria-label="Target Jurisdiction">${countryOpts}</select>
          <button type="button" class="ghost-btn inspector-toggle-btn ${state.rightInspectorOpen ? "active" : ""}" id="btn-toggle-inspector" title="Toggle Regulatory Inspector">
            <span class="${report.score === 100 ? "dot-pass" : "dot-fail"}"></span>
            <span class="font-mono" style="font-size:0.74rem;">${report.score}</span>
            <span style="font-size:0.74rem;">Inspector</span>
          </button>
          <button type="button" class="ghost-btn" id="btn-editor-theme" title="Toggle light/dark mode">${state.theme === "dark" ? "☀" : "☾"}</button>
          ${user ? `
            <button type="button" class="user-chip compact" id="btn-editor-account" title="${esc(user.email)} · Manage account">
              ${userAvatarHtml}
            </button>
          ` : ""}
          <button type="button" class="btn btn-primary btn-sm" id="btn-open-export">Export</button>
        </div>
      </header>

      <div class="editor-main">
        <aside class="left-rail" aria-label="Canva Editor Tools">
          <button type="button" class="rail-btn ${state.activeDrawerTab === "design" ? "active" : ""}" data-rail="design" title="Design & Die-Line"><span class="rail-ico">📐</span><span>Design</span></button>
          <button type="button" class="rail-btn ${state.activeDrawerTab === "elements" ? "active" : ""}" data-rail="elements" title="Shapes & Elements"><span class="rail-ico">❖</span><span>Elements</span></button>
          <button type="button" class="rail-btn ${state.activeDrawerTab === "text" ? "active" : ""}" data-rail="text" title="Text & Fonts"><span class="rail-ico">Aa</span><span>Text</span></button>
          <button type="button" class="rail-btn ${state.activeDrawerTab === "brand" ? "active" : ""}" data-rail="brand" title="Brand & Colors"><span class="rail-ico">🎨</span><span>Brand</span></button>
          <button type="button" class="rail-btn ${state.activeDrawerTab === "draw" ? "active" : ""}" data-rail="draw" title="Freehand Draw & Auto-Shape"><span class="rail-ico">✎</span><span>Draw</span></button>
          <button type="button" class="rail-btn ${state.activeDrawerTab === "uploads" ? "active" : ""}" data-rail="uploads" title="Upload Images"><span class="rail-ico">☁</span><span>Uploads</span></button>
          <button type="button" class="rail-btn ${state.activeDrawerTab === "badges" ? "active" : ""}" data-rail="badges" title="Regulatory Badges"><span class="rail-ico">🛡</span><span>Badges</span></button>
          <button type="button" class="rail-btn ${state.activeDrawerTab === "layers" ? "active" : ""}" data-rail="layers" title="Layers"><span class="rail-ico">☰</span><span>Layers</span></button>
          <button type="button" class="rail-btn ${state.activeDrawerTab === "ai" ? "active" : ""}" data-rail="ai" title="AI Audit"><span class="rail-ico">✨</span><span>Audit</span></button>
        </aside>

        ${renderLeftDrawer(doc, state)}

        <div class="canvas-column">
          <button type="button" class="edge-collapse-tab left" id="btn-edge-left-toggle" title="${state.activeDrawerTab ? "Collapse tools panel" : "Expand tools panel"}">
            ${state.activeDrawerTab ? "‹" : "›"}
          </button>

          <button type="button" class="edge-collapse-tab right" id="btn-edge-right-toggle" title="${state.rightInspectorOpen ? "Collapse Regulatory Inspector" : "Expand Regulatory Inspector"}">
            ${state.rightInspectorOpen ? "›" : "‹"}
          </button>

          ${renderContextualToolbar(doc, state, selectedNode)}

          <div class="canvas-viewport ${state.drawMode ? "draw-cursor" : ""} ${state.copiedStyle ? "painter-cursor" : ""}" id="canvas-viewport">
            ${state.showRulers ? `
              <div class="ruler-corner" id="btn-clear-guides" title="Click to clear custom guides (${(state.customGuides || []).length})">mm</div>
              <div class="ruler-top" id="ruler-top" title="Drag down to add a horizontal guide"></div>
              <div class="ruler-left" id="ruler-left" title="Drag right to add a vertical guide"></div>
            ` : ""}
            <div class="canvas-stage-wrap" id="canvas-stage-wrap">
              <div id="canva-quick-actions" class="canva-quick-actions" style="display:none;">
                ${selectedNode?.type === "text" && !selectedNode?.locked ? `<button type="button" id="qa-edit-text" title="Edit text directly on canvas (Enter)">✎</button>` : ""}
                <button type="button" id="qa-forward" title="Bring Forward">↑</button>
                <button type="button" id="qa-backward" title="Send Backward">↓</button>
                <button type="button" id="qa-duplicate" title="Duplicate (Ctrl+D)">⧉</button>
                <button type="button" id="qa-lock" title="Lock / Unlock">${selectedNode?.locked ? "🔒" : "🔓"}</button>
                <button type="button" id="qa-delete" class="danger" title="Delete (Del)" ${selectedNode?.locked ? "disabled" : ""}>🗑</button>
              </div>
              <div id="konva-host" class="konva-host"></div>
            </div>
          </div>

          <div id="trash-dock" class="trash-dock" aria-hidden="true">
            <img src="/assets/trash-can.png" alt="Trash can" />
            <span>Drop to delete</span>
          </div>

          <div class="floating-bottom-hud">
            <div class="hud-pill">
              <label class="hud-chip ${state.showSafeZone ? "on" : ""}"><input type="checkbox" id="chk-safe" ${state.showSafeZone ? "checked" : ""} hidden />Safe</label>
              <label class="hud-chip ${state.showBleed ? "on" : ""}"><input type="checkbox" id="chk-bleed" ${state.showBleed ? "checked" : ""} hidden />Bleed</label>
              <label class="hud-chip ${state.showGrid ? "on" : ""}"><input type="checkbox" id="chk-grid" ${state.showGrid ? "checked" : ""} hidden />Grid</label>
              <label class="hud-chip ${state.showRulers ? "on" : ""}"><input type="checkbox" id="chk-rulers" ${state.showRulers ? "checked" : ""} hidden />Rulers</label>
              <label class="hud-chip ${state.softProofCmyk ? "on" : ""}"><input type="checkbox" id="chk-cmyk" ${state.softProofCmyk ? "checked" : ""} hidden />CMYK</label>
            </div>
            <div class="hud-pill">
              <button type="button" class="tb-ghost sm font-mono" id="btn-hud-resize" title="Click to change custom resolution &amp; DPI">
                ${doc.displayUnit === "px"
                  ? `${Math.round((doc.widthMm / 25.4) * (doc.dpi || 300))}×${Math.round((doc.heightMm / 25.4) * (doc.dpi || 300))}px`
                  : `${doc.widthMm}×${doc.heightMm}mm`
                } · ${doc.dpi || 300}dpi
              </button>
              <span class="tb-sep"></span>
              <button type="button" class="tb-ghost sm" id="zoom-fit" title="Fit & recenter (Ctrl+0)">Fit</button>
              <button type="button" class="tb-ghost sm" id="zoom-out" title="Zoom out">−</button>
              <input id="zoom-slider" type="range" min="25" max="400" value="${Math.round(state.zoom * 100)}" class="hud-slider" />
              <span id="zoom-pct" class="font-mono" style="font-size:0.7rem;min-width:36px;text-align:center;">${Math.round(state.zoom * 100)}%</span>
              <button type="button" class="tb-ghost sm" id="zoom-in" title="Zoom in">+</button>
            </div>
          </div>
        </div>

        ${renderRightInspector(doc, state, report)}
      </div>
    </div>
  `;

  const hostEl = root.querySelector("#konva-host");
  mountKonvaCanvas(hostEl, doc, state);

  // Drag & drop from left drawer onto Konva canvas
  if (hostEl) {
    hostEl.addEventListener("dragover", (e) => {
      e.preventDefault();
      hostEl.classList.add("drag-over");
    });
    hostEl.addEventListener("dragleave", () => hostEl.classList.remove("drag-over"));
    hostEl.addEventListener("drop", (e) => {
      e.preventDefault();
      hostEl.classList.remove("drag-over");
      const raw = e.dataTransfer?.getData(DND_MIME_TYPE) || e.dataTransfer?.getData("text/plain");
      if (!raw) return;
      try {
        const payload = JSON.parse(raw);
        const stageRect = hostEl.getBoundingClientRect();
        const dropPt = (nodeW, nodeH) => clientPointToCanvasMm({
          clientX: e.clientX,
          clientY: e.clientY,
          stageRect,
          zoom: store.state.zoom || 0.9,
          docWidthMm: doc.widthMm,
          docHeightMm: doc.heightMm,
          nodeWidthMm: nodeW,
          nodeHeightMm: nodeH
        });
        if (payload.dragType === "shape") {
          const spec = SHAPE_LIBRARY.find((s) => s.kind === payload.kind) || SHAPE_LIBRARY[0];
          const pos = dropPt(spec.w, spec.h);
          addNodeAndSelect(createShapeNode(payload.kind, state.activePanel, pos.xMm, pos.yMm));
        } else if (payload.dragType === "badge") {
          const spec = BADGE_CATALOG[payload.kind];
          if (!spec) return;
          const pos = dropPt(spec.defaultWidthMm, spec.defaultHeightMm);
          addNodeAndSelect({
            id: `badge-${Date.now()}`,
            type: "badge",
            panel: state.activePanel,
            name: spec.label,
            badgeKind: payload.kind,
            licenseNumber: payload.kind === "IN_FSSAI_LOGO" ? "10021022000148" : undefined,
            xMm: pos.xMm,
            yMm: pos.yMm,
            widthMm: spec.defaultWidthMm,
            heightMm: spec.defaultHeightMm,
            rotation: 0,
            locked: false,
            visible: true,
            opacity: 1
          });
        } else if (payload.dragType === "sticker") {
          const st = BUILTIN_STICKERS.find((s) => s.id === payload.id);
          if (!st) return;
          const pos = dropPt(st.w, st.h);
          addNodeAndSelect({
            id: `img-${Date.now()}`,
            type: "image",
            panel: state.activePanel,
            name: st.label,
            src: st.src,
            xMm: pos.xMm,
            yMm: pos.yMm,
            widthMm: st.w,
            heightMm: st.h,
            rotation: 0,
            locked: false,
            visible: true,
            opacity: 1
          });
        }
      } catch {
        // Ignore malformed drop
      }
    });
  }

  // Cursor-anchored dynamic zoom (scroll + trackpad pinch + touch pinch) & smooth pan
  const viewportEl = root.querySelector("#canvas-viewport");
  const stageWrapEl = root.querySelector("#canvas-stage-wrap");
  const canvasColEl = root.querySelector(".canvas-column");
  const MIN_ZOOM = 0.25;
  const MAX_ZOOM = 4.0;

  const applyCamera = (updateStage = true) => {
    const zoom = store.state.zoom || 0.78;
    const panX = store.state.panX || 0;
    const panY = store.state.panY || 0;

    if (stageWrapEl) {
      stageWrapEl.style.transform = `translate3d(${panX}px, ${panY}px, 0)`;
    }
    if (canvasColEl) {
      const gridStep = Math.max(12, Math.min(44, roundTo(20 * zoom, 1)));
      canvasColEl.style.backgroundSize = `${gridStep}px ${gridStep}px`;
      canvasColEl.style.backgroundPosition = `${roundTo(panX, 1)}px ${roundTo(panY, 1)}px`;
    }
    if (updateStage && activeStage && hostEl) {
      activeStage.width(Math.round(mmToPx(doc.widthMm) * zoom));
      activeStage.height(Math.round(mmToPx(doc.heightMm) * zoom));
      activeStage.scale({ x: zoom, y: zoom });
      activeStage.batchDraw();
      updateFloatingQuickActions(hostEl, doc, store.state);
    }
    const zoomPctEl = root.querySelector("#zoom-pct");
    const sliderEl = root.querySelector("#zoom-slider");
    if (zoomPctEl) zoomPctEl.textContent = `${Math.round(zoom * 100)}%`;
    if (sliderEl) sliderEl.value = String(Math.round(zoom * 100));

    // Sync millimeter ruler ticks with live zoom & pan
    if (store.state.showRulers && viewportEl && hostEl) {
      const topR = root.querySelector("#ruler-top");
      const leftR = root.querySelector("#ruler-left");
      const vpRect = viewportEl.getBoundingClientRect();
      const hostRect = hostEl.getBoundingClientRect();
      const stepMm = zoom < 0.65 ? 20 : 10;
      if (topR) {
        let html = "";
        for (let mm = 0; mm <= doc.widthMm; mm += stepMm) {
          const leftPx = (hostRect.left - vpRect.left) + mmToPx(mm) * zoom;
          if (leftPx >= 20 && leftPx <= vpRect.width) {
            html += `<span class="ruler-tick-h" style="left:${Math.round(leftPx)}px;">${mm}</span>`;
          }
        }
        topR.innerHTML = html;
      }
      if (leftR) {
        let html = "";
        for (let mm = 0; mm <= doc.heightMm; mm += stepMm) {
          const topPx = (hostRect.top - vpRect.top) + mmToPx(mm) * zoom;
          if (topPx >= 20 && topPx <= vpRect.height) {
            html += `<span class="ruler-tick-v" style="top:${Math.round(topPx)}px;">${mm}</span>`;
          }
        }
        leftR.innerHTML = html;
      }
    }
  };

  const zoomAtPoint = (rawNextZoom, clientX, clientY) => {
    if (!viewportEl || !activeStage) return;
    const oldZoom = store.state.zoom || 0.78;
    const nextZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, roundTo(rawNextZoom, 4)));
    if (Math.abs(nextZoom - oldZoom) < 0.0005) return;

    const vpRect = viewportEl.getBoundingClientRect();
    const vpCx = vpRect.left + vpRect.width / 2;
    const vpCy = vpRect.top + vpRect.height / 2;
    const oldPanX = store.state.panX || 0;
    const oldPanY = store.state.panY || 0;
    const hostCx = vpCx + oldPanX;
    const hostCy = vpCy + oldPanY;

    const dx = clientX - hostCx;
    const dy = clientY - hostCy;
    const ratio = nextZoom / oldZoom;

    store.state.zoom = nextZoom;
    store.state.panX = roundTo(oldPanX + dx * (1 - ratio), 2);
    store.state.panY = roundTo(oldPanY + dy * (1 - ratio), 2);
    applyCamera(true);
  };

  // Apply persisted camera position immediately on mount
  applyCamera(false);

  if (viewportEl && hostEl) {
    // Mouse wheel scroll OR trackpad pinch-to-zoom — always zooms directly at cursor position
    viewportEl.addEventListener("wheel", (e) => {
      e.preventDefault();
      if (!activeStage) return;
      let delta = e.deltaY;
      if (e.deltaMode === 1) delta *= 16;
      else if (e.deltaMode === 2) delta *= 320;
      const clamped = Math.max(-140, Math.min(140, delta));
      const sensitivity = (e.ctrlKey || e.metaKey) ? 0.0085 : 0.0018;
      const factor = Math.exp(-clamped * sensitivity);
      zoomAtPoint((store.state.zoom || 0.78) * factor, e.clientX, e.clientY);
    }, { passive: false });

    // Safari trackpad gesture support
    let gestureBaseZoom = store.state.zoom || 0.78;
    viewportEl.addEventListener("gesturestart", (e) => {
      e.preventDefault();
      gestureBaseZoom = store.state.zoom || 0.78;
    });
    viewportEl.addEventListener("gesturechange", (e) => {
      e.preventDefault();
      zoomAtPoint(gestureBaseZoom * e.scale, e.clientX || (viewportEl.clientWidth / 2), e.clientY || (viewportEl.clientHeight / 2));
    });

    // Pan via Space+Drag, Middle-click drag, or dragging empty dot-grid area
    let isPanning = false;
    let panStartClientX = 0;
    let panStartClientY = 0;
    let panOriginX = 0;
    let panOriginY = 0;

    viewportEl.addEventListener("pointerdown", (e) => {
      const isMiddle = e.button === 1;
      const isEmptyBg = e.button === 0 && (e.target === viewportEl || e.target === stageWrapEl);
      const isSpaceDrag = e.button === 0 && spacePanHeld;
      if (!isMiddle && !isEmptyBg && !isSpaceDrag) return;
      e.preventDefault();
      isPanning = true;
      panStartClientX = e.clientX;
      panStartClientY = e.clientY;
      panOriginX = store.state.panX || 0;
      panOriginY = store.state.panY || 0;
      viewportEl.classList.add("panning");
      viewportEl.setPointerCapture?.(e.pointerId);
    });

    viewportEl.addEventListener("pointermove", (e) => {
      if (!isPanning) return;
      store.state.panX = roundTo(panOriginX + (e.clientX - panStartClientX), 1);
      store.state.panY = roundTo(panOriginY + (e.clientY - panStartClientY), 1);
      applyCamera(false);
    });

    const stopPan = () => {
      if (!isPanning) return;
      isPanning = false;
      viewportEl.classList.remove("panning");
    };
    viewportEl.addEventListener("pointerup", stopPan);
    viewportEl.addEventListener("pointercancel", stopPan);

    // Two-finger touch pinch-to-zoom anchored at finger midpoint
    let touchPinchDist = 0;
    let touchMidX = 0;
    let touchMidY = 0;
    viewportEl.addEventListener("touchstart", (e) => {
      if (e.touches.length === 2) {
        const [t1, t2] = e.touches;
        touchPinchDist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
        touchMidX = (t1.clientX + t2.clientX) / 2;
        touchMidY = (t1.clientY + t2.clientY) / 2;
      }
    }, { passive: true });
    viewportEl.addEventListener("touchmove", (e) => {
      if (e.touches.length === 2 && touchPinchDist > 0) {
        e.preventDefault();
        const [t1, t2] = e.touches;
        const nextDist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
        const nextMidX = (t1.clientX + t2.clientX) / 2;
        const nextMidY = (t1.clientY + t2.clientY) / 2;
        const scaleRatio = nextDist / touchPinchDist;
        store.state.panX = roundTo((store.state.panX || 0) + (nextMidX - touchMidX), 1);
        store.state.panY = roundTo((store.state.panY || 0) + (nextMidY - touchMidY), 1);
        zoomAtPoint((store.state.zoom || 0.78) * scaleRatio, nextMidX, nextMidY);
        touchPinchDist = nextDist;
        touchMidX = nextMidX;
        touchMidY = nextMidY;
      }
    }, { passive: false });
    viewportEl.addEventListener("touchend", () => { touchPinchDist = 0; });
  }

  // Topbar bindings
  root.querySelector("#btn-back-home")?.addEventListener("click", () => store.closeToLauncher());
  root.querySelector("#btn-undo")?.addEventListener("click", () => store.undo());
  root.querySelector("#btn-redo")?.addEventListener("click", () => store.redo());
  root.querySelector("#btn-open-export")?.addEventListener("click", () => openExportModal(doc, report));
  root.querySelector("#btn-editor-theme")?.addEventListener("click", () => store.toggleTheme());
  root.querySelector("#btn-editor-account")?.addEventListener("click", () => {
    store.closeToLauncher();
    store.navigateToPage("login");
  });
  root.querySelector("#select-country")?.addEventListener("change", (e) => store.switchActiveCountry(e.target.value));
  root.querySelector("#doc-title-input")?.addEventListener("change", (e) => {
    const val = e.target.value.trim() || "Untitled Package";
    store.mutateActiveProject((d) => { d.name = val; });
  });

  // File menu
  root.querySelector("#btn-file-menu")?.addEventListener("click", (e) => {
    e.stopPropagation();
    fileMenuOpen = !fileMenuOpen;
    root.querySelector("#file-dropdown")?.classList.toggle("open", fileMenuOpen);
  });
  root.querySelector("#file-new")?.addEventListener("click", () => {
    closeTransientMenus();
    store.createNewProject("New Packaging Label", doc.country);
  });
  root.querySelector("#file-export-json")?.addEventListener("click", () => {
    closeTransientMenus();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(doc, null, 2)], { type: "application/json" }));
    a.download = `${doc.sku || "everly-project"}.everly.json`;
    a.click();
    store.showToast("Saved project JSON");
  });
  root.querySelector("#file-import-json")?.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const check = validateImportedProjectJson(String(reader.result || ""), file.size);
      if (!check.valid) {
        store.showToast(check.error);
        return;
      }
      store.importProject(check.doc);
    };
    reader.readAsText(file);
  });
  root.querySelector("#file-autofix")?.addEventListener("click", () => {
    closeTransientMenus();
    store.autoFixActive();
  });
  root.querySelector("#file-sim-violation")?.addEventListener("click", () => {
    closeTransientMenus();
    store.simulateViolationActive();
  });

  // Collapsible sidebars & accordion panels
  root.querySelector("#btn-toggle-inspector")?.addEventListener("click", () => store.toggleRightInspector());
  root.querySelector("#btn-collapse-inspector")?.addEventListener("click", () => store.toggleRightInspector());
  root.querySelector("#btn-edge-right-toggle")?.addEventListener("click", () => store.toggleRightInspector());
  root.querySelector("#btn-edge-left-toggle")?.addEventListener("click", () => store.toggleLeftDrawer());
  root.querySelector("#close-drawer")?.addEventListener("click", () => store.setState({ activeDrawerTab: null }));

  root.querySelectorAll("[data-rail]").forEach((b) => {
    b.addEventListener("click", () => store.toggleLeftDrawer(b.dataset.rail));
  });
  root.querySelectorAll("[data-inspector-sec]").forEach((b) => {
    b.addEventListener("click", () => store.toggleInspectorSection(b.dataset.inspectorSec));
  });
  root.querySelectorAll("[data-drawer-sec]").forEach((b) => {
    b.addEventListener("click", () => store.toggleDrawerSection(b.dataset.drawerSec));
  });
  root.querySelectorAll("[data-panel]").forEach((b) => {
    b.addEventListener("click", () => store.setState({ activePanel: b.dataset.panel, selectedNodeId: null }));
  });

  // Left drawer: Design & Custom Resolution
  root.querySelector("#btn-open-resize")?.addEventListener("click", () => openResizeModal(doc));
  root.querySelector("#btn-hud-resize")?.addEventListener("click", () => openResizeModal(doc));
  root.querySelector("#btn-drawer-resize-modal")?.addEventListener("click", () => openResizeModal(doc));
  root.querySelector("#file-resize")?.addEventListener("click", () => {
    closeTransientMenus();
    openResizeModal(doc);
  });

  const applyInlineDrawerResize = () => {
    const u = root.querySelector("#doc-unit")?.value || doc.displayUnit || "px";
    const d = Math.max(36, Math.min(1200, Number(root.querySelector("#doc-dpi")?.value) || doc.dpi || 300));
    const wMm = displayUnitToMm(root.querySelector("#doc-w")?.value, u, d);
    const hMm = displayUnitToMm(root.querySelector("#doc-h")?.value, u, d);
    store.resizeActiveDocument({ widthMm: wMm, heightMm: hMm, dpi: d, displayUnit: u, scaleArtwork: false });
  };
  root.querySelector("#doc-w")?.addEventListener("change", applyInlineDrawerResize);
  root.querySelector("#doc-h")?.addEventListener("change", applyInlineDrawerResize);
  root.querySelector("#doc-dpi")?.addEventListener("change", applyInlineDrawerResize);
  root.querySelector("#doc-unit")?.addEventListener("change", (e) => {
    store.mutateActiveProject((d) => { d.displayUnit = e.target.value; }, false);
  });
  root.querySelectorAll("[data-preset-w]").forEach((b) => {
    b.addEventListener("click", () => {
      store.resizeActiveDocument({
        widthMm: Number(b.dataset.presetW),
        heightMm: Number(b.dataset.presetH),
        dpi: Number(b.dataset.presetDpi) || doc.dpi || 300,
        displayUnit: b.dataset.presetU || "mm",
        scaleArtwork: true
      });
    });
  });
  root.querySelectorAll("[data-switch-project]").forEach((b) => {
    b.addEventListener("click", () => store.openProject(b.dataset.switchProject));
  });

  // Left drawer: Elements search + drag + click
  const searchEl = root.querySelector("#element-search-input");
  if (searchEl) {
    searchEl.addEventListener("input", (e) => {
      store.setState({ elementSearch: e.target.value });
      const nextInput = document.getElementById("element-search-input");
      if (nextInput) {
        nextInput.focus();
        nextInput.setSelectionRange(nextInput.value.length, nextInput.value.length);
      }
    });
  }

  root.querySelectorAll("[data-add-shape]").forEach((b) => {
    b.addEventListener("click", () => addNodeAndSelect(createShapeNode(b.dataset.addShape, state.activePanel)));
    b.addEventListener("dragstart", (e) => {
      e.dataTransfer?.setData(DND_MIME_TYPE, JSON.stringify({ dragType: "shape", kind: b.dataset.addShape }));
    });
  });

  root.querySelectorAll("[data-add-sticker]").forEach((b) => {
    b.addEventListener("click", () => {
      const st = BUILTIN_STICKERS.find((s) => s.id === b.dataset.addSticker);
      if (!st) return;
      addNodeAndSelect({
        id: `img-${Date.now()}`,
        type: "image",
        panel: state.activePanel,
        name: st.label,
        src: st.src,
        xMm: roundTo((doc.widthMm - st.w) / 2, 1),
        yMm: 36,
        widthMm: st.w,
        heightMm: st.h,
        rotation: 0,
        locked: false,
        visible: true,
        opacity: 1
      });
    });
    b.addEventListener("dragstart", (e) => {
      e.dataTransfer?.setData(DND_MIME_TYPE, JSON.stringify({ dragType: "sticker", id: b.dataset.addSticker }));
    });
  });

  root.querySelector("#btn-add-nutrition")?.addEventListener("click", () => {
    addNodeAndSelect({
      id: `nut-${Date.now()}`,
      type: "nutrition",
      panel: state.activePanel,
      name: "Nutrition Facts Table",
      xMm: 12,
      yMm: 42,
      widthMm: 62,
      heightMm: 78,
      accentColor: "#0F172A",
      backgroundColor: "#FFFFFF",
      textColor: "#0F172A",
      rotation: 0,
      locked: false,
      visible: true,
      opacity: 1
    });
  });

  root.querySelector("#btn-add-barcode")?.addEventListener("click", () => {
    addNodeAndSelect({
      id: `bar-${Date.now()}`,
      type: "barcode",
      panel: state.activePanel,
      name: "EAN-13 Barcode",
      value: "8901234567890",
      barColor: "#08080A",
      xMm: 14,
      yMm: Math.max(20, doc.heightMm - 36),
      widthMm: 44,
      heightMm: 24,
      rotation: 0,
      locked: false,
      visible: true,
      opacity: 1
    });
  });

  // Left drawer: Badges
  root.querySelectorAll("[data-add-badge]").forEach((b) => {
    b.addEventListener("click", () => {
      const kind = b.dataset.addBadge;
      const spec = BADGE_CATALOG[kind];
      addNodeAndSelect({
        id: `badge-${Date.now()}`,
        type: "badge",
        panel: state.activePanel,
        name: spec.label,
        badgeKind: kind,
        licenseNumber: kind === "IN_FSSAI_LOGO" ? "10021022000148" : undefined,
        xMm: 12,
        yMm: 12,
        widthMm: spec.defaultWidthMm,
        heightMm: spec.defaultHeightMm,
        rotation: 0,
        locked: false,
        visible: true,
        opacity: 1
      });
    });
    b.addEventListener("dragstart", (e) => {
      e.dataTransfer?.setData(DND_MIME_TYPE, JSON.stringify({ dragType: "badge", kind: b.dataset.addBadge }));
    });
  });

  // Left drawer: Text presets
  const addTextNode = (opts) => addNodeAndSelect({
    id: `txt-${Date.now()}`,
    type: "text",
    panel: state.activePanel,
    fontFamily: "Figtree",
    fontWeight: "400",
    fill: "#08080A",
    align: "left",
    lineHeight: 1.25,
    xMm: 12,
    yMm: 24,
    widthMm: 86,
    heightMm: 14,
    rotation: 0,
    locked: false,
    visible: true,
    opacity: 1,
    ...opts
  });

  root.querySelector("#btn-add-heading")?.addEventListener("click", () => addTextNode({
    name: "Heading",
    text: "PRODUCT HEADLINE",
    fontFamily: "Space Grotesk",
    fontSizePt: 20,
    fontWeight: "700",
    align: "center",
    role: "brand",
    yMm: 18
  }));
  root.querySelector("#btn-add-subheading")?.addEventListener("click", () => addTextNode({
    name: "Subheading",
    text: "Artisan Small-Batch Recipe",
    fontFamily: "Fraunces",
    fontSizePt: 13,
    fontWeight: "600",
    align: "center",
    role: "product_identity",
    yMm: 34
  }));
  root.querySelector("#btn-add-body")?.addEventListener("click", () => addTextNode({
    name: "Body Copy",
    text: "Ingredients: Whole grain oats, cold-pressed oil, sea salt.",
    fontFamily: "Plus Jakarta Sans",
    fontSizePt: 9.5,
    role: "ingredients",
    yMm: 50
  }));
  root.querySelector("#btn-add-netqty")?.addEventListener("click", () => addTextNode({
    name: "Net Quantity",
    text: "NET WT: 150 g",
    fontFamily: "IBM Plex Mono",
    fontSizePt: 12,
    fontWeight: "700",
    role: "net_quantity",
    yMm: Math.max(20, doc.heightMm - 24)
  }));
  root.querySelector("#btn-add-allergen")?.addEventListener("click", () => addTextNode({
    name: "Allergen Statement",
    text: "ALLERGEN ADVICE: CONTAINS MILK AND SOY.",
    fontFamily: "Plus Jakarta Sans",
    fontSizePt: 9.5,
    fontWeight: "700",
    fill: "#991B1B",
    role: "allergen_statement",
    yMm: 72
  }));
  root.querySelector("#btn-add-mfg")?.addEventListener("click", () => addTextNode({
    name: "Manufacturer Info",
    text: "Mfg & Mktd by Everly Foods Pvt. Ltd., Pune 411001. Care: care@everly.studio",
    fontFamily: "Plus Jakarta Sans",
    fontSizePt: 9,
    role: "manufacturer_info",
    yMm: 96
  }));
  root.querySelector("#btn-add-mrp")?.addEventListener("click", () => addTextNode({
    name: "MRP & Batch Code",
    text: "MRP ₹60.00 (Incl. of all taxes) · Batch EV26 · Use By: 05/2027",
    fontFamily: "IBM Plex Mono",
    fontSizePt: 9,
    fontWeight: "600",
    role: "mrp_batch",
    yMm: 116
  }));

  root.querySelectorAll("[data-font-pair]").forEach((b) => {
    b.addEventListener("click", () => store.applyFontPairing(b.dataset.fontPair));
  });

  // Left drawer: Brand & Canvas Background
  const setCanvasBg = (hex) => {
    store.mutateActiveProject((d) => {
      d.backgroundColor = hex;
      const bgShape = d.nodes.find(
        (n) => n.panel === state.activePanel && n.type === "shape" && n.xMm <= 1 && n.yMm <= 1 && n.widthMm >= d.widthMm - 2
      );
      if (bgShape) bgShape.fill = hex;
    });
  };
  root.querySelector("#canvas-bg-picker")?.addEventListener("change", (e) => setCanvasBg(e.target.value));
  root.querySelector("#tb-bg-color")?.addEventListener("change", (e) => setCanvasBg(e.target.value));
  root.querySelectorAll("[data-bg-swatch]").forEach((b) => {
    b.addEventListener("click", () => setCanvasBg(b.dataset.bgSwatch));
  });
  root.querySelectorAll("[data-palette]").forEach((b) => {
    b.addEventListener("click", () => store.applyBrandPalette(b.dataset.palette));
  });

  // Left drawer: Uploads
  root.querySelector("#upload-image-input")?.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const errEl = root.querySelector("#upload-error");
    const preCheck = validateUploadedImageFile(file);
    if (!preCheck.valid) {
      if (errEl) errEl.textContent = preCheck.error;
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      const postCheck = validateUploadedImageFile(file, dataUrl);
      if (!postCheck.valid) {
        if (errEl) errEl.textContent = postCheck.error;
        return;
      }
      const asset = { name: postCheck.sanitizedName, src: dataUrl };
      store.addUploadedAsset(asset);
      addNodeAndSelect({
        id: `upload-${Date.now()}`,
        type: "image",
        panel: state.activePanel,
        name: asset.name,
        src: asset.src,
        xMm: 22,
        yMm: 36,
        widthMm: 64,
        heightMm: 64,
        rotation: 0,
        locked: false,
        visible: true,
        opacity: 1
      });
      store.showToast(`Uploaded & placed "${asset.name}"`);
    };
    reader.readAsDataURL(file);
  });

  root.querySelectorAll("[data-add-upload]").forEach((b) => {
    b.addEventListener("click", () => {
      const asset = state.uploadedAssets[Number(b.dataset.addUpload)];
      if (!asset) return;
      addNodeAndSelect({
        id: `upload-${Date.now()}`,
        type: "image",
        panel: state.activePanel,
        name: asset.name,
        src: asset.src,
        xMm: 22,
        yMm: 36,
        widthMm: 64,
        heightMm: 64,
        rotation: 0,
        locked: false,
        visible: true,
        opacity: 1
      });
    });
  });

  // Left drawer: Layers panel
  root.querySelectorAll("[data-select-layer]").forEach((row) => {
    row.addEventListener("click", (e) => {
      if (e.target.closest("button")) return;
      store.setState({ selectedNodeId: row.dataset.selectLayer });
    });
  });
  root.querySelectorAll("[data-layer-up]").forEach((b) => {
    b.addEventListener("click", () => store.reorderNode(b.dataset.layerUp, "forward"));
  });
  root.querySelectorAll("[data-layer-down]").forEach((b) => {
    b.addEventListener("click", () => store.reorderNode(b.dataset.layerDown, "backward"));
  });
  root.querySelectorAll("[data-layer-vis]").forEach((b) => {
    b.addEventListener("click", () => store.toggleNodeVisibility(b.dataset.layerVis));
  });
  root.querySelectorAll("[data-layer-lock]").forEach((b) => {
    b.addEventListener("click", () => store.toggleNodeLock(b.dataset.layerLock));
  });
  root.querySelectorAll("[data-layer-del]").forEach((b) => {
    b.addEventListener("click", () => store.deleteNodeById(b.dataset.layerDel));
  });

  // Quick-add buttons in empty toolbar
  root.querySelector("#tb-quick-text")?.addEventListener("click", () => addTextNode({
    name: "Text Box",
    text: "Double-click to edit",
    fontSizePt: 14,
    fontWeight: "600",
    role: "decorative",
    align: "center",
    yMm: 45
  }));
  root.querySelector("#tb-quick-shape")?.addEventListener("click", () => addNodeAndSelect(createShapeNode("card", state.activePanel)));
  root.querySelector("#tb-quick-upload")?.addEventListener("click", () => store.setState({ activeDrawerTab: "uploads", lastDrawerTab: "uploads" }));

  // Contextual toolbar controls
  root.querySelector("#btn-inline-edit-text")?.addEventListener("click", () => {
    triggerInlineEditForNode(state.selectedNodeId);
  });
  root.querySelector("#node-pt")?.addEventListener("change", (e) => {
    const val = Math.max(4, Math.min(96, Number(e.target.value) || 10));
    store.mutateActiveProject((d) => {
      const n = d.nodes.find((item) => item.id === state.selectedNodeId);
      if (n) n.fontSizePt = val;
    });
  });
  root.querySelector("#btn-pt-dec")?.addEventListener("click", () => {
    store.mutateActiveProject((d) => {
      const n = d.nodes.find((item) => item.id === state.selectedNodeId);
      if (n) n.fontSizePt = Math.max(4, roundTo((n.fontSizePt || 10) - 1, 1));
    });
  });
  root.querySelector("#btn-pt-inc")?.addEventListener("click", () => {
    store.mutateActiveProject((d) => {
      const n = d.nodes.find((item) => item.id === state.selectedNodeId);
      if (n) n.fontSizePt = Math.min(96, roundTo((n.fontSizePt || 10) + 1, 1));
    });
  });
  root.querySelector("#btn-toggle-bold")?.addEventListener("click", () => {
    store.mutateActiveProject((d) => {
      const n = d.nodes.find((item) => item.id === state.selectedNodeId);
      if (n) n.fontWeight = (n.fontWeight === "700" || n.fontWeight === "600") ? "400" : "700";
    });
  });
  root.querySelector("#btn-toggle-italic")?.addEventListener("click", () => {
    store.mutateActiveProject((d) => {
      const n = d.nodes.find((item) => item.id === state.selectedNodeId);
      if (n) n.fontStyle = n.fontStyle === "italic" ? "normal" : "italic";
    });
  });
  root.querySelector("#btn-toggle-underline")?.addEventListener("click", () => {
    store.mutateActiveProject((d) => {
      const n = d.nodes.find((item) => item.id === state.selectedNodeId);
      if (n) n.underline = !n.underline;
    });
  });
  root.querySelector("#btn-toggle-upper")?.addEventListener("click", () => {
    store.mutateActiveProject((d) => {
      const n = d.nodes.find((item) => item.id === state.selectedNodeId);
      if (n) n.uppercase = !n.uppercase;
    });
  });
  root.querySelector("#btn-toggle-shadow")?.addEventListener("click", () => {
    store.mutateActiveProject((d) => {
      const n = d.nodes.find((item) => item.id === state.selectedNodeId);
      if (n) n.shadowEnabled = !n.shadowEnabled;
    });
  });
  root.querySelector("#node-align-text")?.addEventListener("change", (e) => {
    store.mutateActiveProject((d) => {
      const n = d.nodes.find((item) => item.id === state.selectedNodeId);
      if (n) n.align = e.target.value;
    });
  });
  root.querySelector("#node-color")?.addEventListener("change", (e) => {
    store.mutateActiveProject((d) => {
      const n = d.nodes.find((item) => item.id === state.selectedNodeId);
      if (n) n.fill = e.target.value;
    });
  });
  root.querySelector("#node-stroke-color")?.addEventListener("change", (e) => {
    store.mutateActiveProject((d) => {
      const n = d.nodes.find((item) => item.id === state.selectedNodeId);
      if (n) {
        n.stroke = e.target.value;
        if (!n.strokeWidthMm) n.strokeWidthMm = 0.5;
      }
    });
  });
  root.querySelector("#node-stroke-w")?.addEventListener("change", (e) => {
    store.mutateActiveProject((d) => {
      const n = d.nodes.find((item) => item.id === state.selectedNodeId);
      if (n) n.strokeWidthMm = Math.max(0, Math.min(10, Number(e.target.value) || 0));
    });
  });
  root.querySelector("#node-radius")?.addEventListener("change", (e) => {
    const val = Math.max(0, Math.min(50, Number(e.target.value) || 0));
    store.mutateActiveProject((d) => {
      const n = d.nodes.find((item) => item.id === state.selectedNodeId);
      if (n) n.cornerRadiusMm = val;
    });
  });
  root.querySelector("#node-font")?.addEventListener("change", (e) => {
    store.mutateActiveProject((d) => {
      const n = d.nodes.find((item) => item.id === state.selectedNodeId);
      if (n) n.fontFamily = e.target.value;
    });
  });
  root.querySelector("#node-opacity")?.addEventListener("change", (e) => {
    const val = Math.max(0.1, Math.min(1, Number(e.target.value) / 100));
    store.mutateActiveProject((d) => {
      const n = d.nodes.find((item) => item.id === state.selectedNodeId);
      if (n) n.opacity = roundTo(val, 2);
    });
  });
  root.querySelector("#btn-flip-x")?.addEventListener("click", () => {
    store.mutateActiveProject((d) => {
      const n = d.nodes.find((item) => item.id === state.selectedNodeId);
      if (n) n.flipX = !n.flipX;
    });
  });
  root.querySelector("#btn-flip-y")?.addEventListener("click", () => {
    store.mutateActiveProject((d) => {
      const n = d.nodes.find((item) => item.id === state.selectedNodeId);
      if (n) n.flipY = !n.flipY;
    });
  });
  root.querySelector("#node-barcode-val")?.addEventListener("change", (e) => {
    store.mutateActiveProject((d) => {
      const n = d.nodes.find((item) => item.id === state.selectedNodeId);
      if (n) n.value = e.target.value.trim() || "8901234567890";
    });
  });
  root.querySelector("#node-barcode-color")?.addEventListener("change", (e) => {
    store.mutateActiveProject((d) => {
      const n = d.nodes.find((item) => item.id === state.selectedNodeId);
      if (n) n.barColor = e.target.value;
    });
  });
  root.querySelector("#node-nut-accent")?.addEventListener("change", (e) => {
    store.mutateActiveProject((d) => {
      const n = d.nodes.find((item) => item.id === state.selectedNodeId);
      if (n) n.accentColor = e.target.value;
    });
  });
  root.querySelector("#btn-edit-nutrition-data")?.addEventListener("click", () => {
    store.setState({
      rightInspectorOpen: true,
      inspectorSections: { ...state.inspectorSections, nutrition: true }
    });
  });
  root.querySelector("#node-license-val")?.addEventListener("change", (e) => {
    store.mutateActiveProject((d) => {
      const n = d.nodes.find((item) => item.id === state.selectedNodeId);
      if (n) n.licenseNumber = e.target.value.trim() || "10021022000148";
    });
  });

  // Align & Layer Order dropdown
  root.querySelector("#btn-align-menu")?.addEventListener("click", (e) => {
    e.stopPropagation();
    alignMenuOpen = !alignMenuOpen;
    root.querySelector("#align-dropdown")?.classList.toggle("open", alignMenuOpen);
  });
  root.querySelectorAll("[data-align]").forEach((b) => {
    b.addEventListener("click", () => {
      closeTransientMenus();
      store.mutateActiveProject((d) => {
        const n = d.nodes.find((item) => item.id === state.selectedNodeId);
        if (!n || n.locked) return;
        const pos = computeAlignedPositionMm(n, d.widthMm, d.heightMm, b.dataset.align);
        Object.assign(n, pos);
      });
    });
  });
  root.querySelectorAll("[data-order]").forEach((b) => {
    b.addEventListener("click", () => {
      closeTransientMenus();
      store.reorderNode(state.selectedNodeId, b.dataset.order);
    });
  });

  // Toolbar + Floating quick-action pill universal actions
  root.querySelector("#btn-lock-node")?.addEventListener("click", () => store.toggleNodeLock(state.selectedNodeId));
  root.querySelector("#btn-duplicate-node")?.addEventListener("click", () => store.duplicateNodeById(state.selectedNodeId));
  root.querySelector("#btn-delete-node")?.addEventListener("click", () => store.deleteSelectedNode());

  root.querySelector("#qa-edit-text")?.addEventListener("click", () => triggerInlineEditForNode(state.selectedNodeId));
  root.querySelector("#qa-forward")?.addEventListener("click", () => store.reorderNode(state.selectedNodeId, "forward"));
  root.querySelector("#qa-backward")?.addEventListener("click", () => store.reorderNode(state.selectedNodeId, "backward"));
  root.querySelector("#qa-duplicate")?.addEventListener("click", () => store.duplicateNodeById(state.selectedNodeId));
  root.querySelector("#qa-lock")?.addEventListener("click", () => store.toggleNodeLock(state.selectedNodeId));
  root.querySelector("#qa-delete")?.addEventListener("click", () => store.deleteSelectedNode());

  // Right Inspector interactions
  root.querySelector("#btn-autofix")?.addEventListener("click", () => store.autoFixActive());
  root.querySelector("#btn-drawer-autofix")?.addEventListener("click", () => store.autoFixActive());
  root.querySelector("#btn-simulate-violation")?.addEventListener("click", () => store.simulateViolationActive());

  root.querySelectorAll("[data-focus-node]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const nodeId = btn.dataset.focusNode;
      const panel = btn.dataset.focusPanel;
      const patch = {};
      if (panel === "PDP" || panel === "BACK") patch.activePanel = panel;
      if (nodeId) patch.selectedNodeId = nodeId;
      if (Object.keys(patch).length > 0) store.setState(patch);
    });
  });

  // Metadata & Nutrition live editors in Right Inspector
  root.querySelector("#meta-sku")?.addEventListener("change", (e) => {
    store.mutateActiveProject((d) => { d.sku = e.target.value.trim(); });
  });
  root.querySelector("#meta-allergens")?.addEventListener("change", (e) => {
    const arr = e.target.value.split(",").map((s) => s.trim()).filter(Boolean);
    store.mutateActiveProject((d) => { d.declaredAllergens = arr; });
  });
  root.querySelector("#meta-veg")?.addEventListener("change", (e) => {
    store.mutateActiveProject((d) => { d.isVegetarian = e.target.checked; });
  });
  root.querySelector("#meta-bev")?.addEventListener("change", (e) => {
    store.mutateActiveProject((d) => { d.isBeverage = e.target.checked; });
  });

  const bindNutField = (id, key, isNum = true) => {
    root.querySelector(id)?.addEventListener("change", (e) => {
      store.mutateActiveProject((d) => {
        if (!d.nutrition) d.nutrition = {};
        d.nutrition[key] = isNum ? Number(e.target.value) || 0 : e.target.value;
      });
    });
  };
  bindNutField("#nut-serving", "servingLabel", false);
  bindNutField("#nut-kcal", "energyKcal", true);
  bindNutField("#nut-protein", "proteinG", true);
  bindNutField("#nut-fat", "totalFatG", true);
  bindNutField("#nut-satfat", "saturatedFatG", true);
  bindNutField("#nut-carbs", "carbohydrateG", true);
  bindNutField("#nut-sugars", "totalSugarsG", true);
  bindNutField("#nut-sodium", "sodiumMg", true);

  // Bottom bar controls
  root.querySelector("#chk-safe")?.addEventListener("change", (e) => store.setState({ showSafeZone: e.target.checked }));
  root.querySelector("#chk-bleed")?.addEventListener("change", (e) => store.setState({ showBleed: e.target.checked }));
  root.querySelector("#chk-grid")?.addEventListener("change", (e) => store.setState({ showGrid: e.target.checked }));
  root.querySelector("#chk-rulers")?.addEventListener("change", (e) => store.setState({ showRulers: e.target.checked }));
  root.querySelector("#chk-cmyk")?.addEventListener("change", (e) => store.setState({ softProofCmyk: e.target.checked }));

  // Rulers: click corner to clear guides, drag out from top/left ruler to drop custom guide
  root.querySelector("#btn-clear-guides")?.addEventListener("click", () => store.clearCustomGuides());
  const bindRulerDrag = (rulerId, orientation) => {
    const el = root.querySelector(rulerId);
    if (!el || !hostEl) return;
    el.addEventListener("pointerdown", (startEvt) => {
      startEvt.preventDefault();
      const onUp = (upEvt) => {
        window.removeEventListener("pointerup", onUp);
        const hostRect = hostEl.getBoundingClientRect();
        const zoom = store.state.zoom || 0.78;
        if (orientation === "horizontal") {
          const yMm = roundTo(pxToMm((upEvt.clientY - hostRect.top) / zoom), 1);
          if (yMm > 0 && yMm < doc.heightMm) store.addCustomGuide("horizontal", yMm);
        } else {
          const xMm = roundTo(pxToMm((upEvt.clientX - hostRect.left) / zoom), 1);
          if (xMm > 0 && xMm < doc.widthMm) store.addCustomGuide("vertical", xMm);
        }
      };
      window.addEventListener("pointerup", onUp, { once: true });
    });
  };
  bindRulerDrag("#ruler-top", "horizontal");
  bindRulerDrag("#ruler-left", "vertical");

  // Brand Styles Shuffle
  root.querySelector("#btn-shuffle-brand")?.addEventListener("click", () => {
    store.applyBrandPalette(store.state.lastPaletteId, true);
  });

  // Freehand Draw tool drawer & floating pill bindings
  root.querySelector("#btn-toggle-drawmode")?.addEventListener("click", () => {
    store.setState({ drawMode: !state.drawMode, selectedNodeId: null, selectedNodeIds: [] });
  });
  root.querySelector("#tb-exit-draw")?.addEventListener("click", () => store.setState({ drawMode: false }));
  root.querySelectorAll("[data-draw-tool]").forEach((b) => {
    b.addEventListener("click", () => store.setState({ drawTool: b.dataset.drawTool, drawMode: true }));
  });
  root.querySelector("#draw-color-picker")?.addEventListener("change", (e) => store.setState({ drawColor: e.target.value }));
  root.querySelector("#tb-draw-color")?.addEventListener("change", (e) => store.setState({ drawColor: e.target.value }));
  root.querySelectorAll("[data-draw-swatch]").forEach((b) => {
    b.addEventListener("click", () => store.setState({ drawColor: b.dataset.drawSwatch, drawMode: true }));
  });
  root.querySelector("#draw-size-slider")?.addEventListener("input", (e) => store.setState({ drawSizeMm: Number(e.target.value) || 1.2 }));
  root.querySelector("#chk-draw-autoshape")?.addEventListener("change", (e) => store.setState({ drawAutoShape: e.target.checked }));
  root.querySelector("#tb-draw-autoshape")?.addEventListener("click", () => store.setState({ drawAutoShape: !state.drawAutoShape }));

  // Magic Quick Actions, Multi-select Group/Ungroup/Tidy Up, Format Painter
  root.querySelector("#tb-open-magic")?.addEventListener("click", () => openQuickActionsPalette(doc));
  root.querySelector("#btn-group-nodes")?.addEventListener("click", () => store.groupSelectedNodes());
  root.querySelector("#btn-ungroup-nodes")?.addEventListener("click", () => store.ungroupSelectedNodes());
  root.querySelector("#btn-tidy-up")?.addEventListener("click", () => store.tidyUpSelectedNodes());
  root.querySelector("#btn-copy-style")?.addEventListener("click", () => store.copyStyleFromSelected());
  root.querySelector("#tb-cancel-copystyle")?.addEventListener("click", () => store.setState({ copiedStyle: null }));

  // Text Effects & Curved Text popover
  root.querySelector("#btn-effects-menu")?.addEventListener("click", (e) => {
    e.stopPropagation();
    effectsMenuOpen = !effectsMenuOpen;
    root.querySelector("#effects-dropdown")?.classList.toggle("open", effectsMenuOpen);
  });
  root.querySelectorAll("[data-text-effect]").forEach((b) => {
    b.addEventListener("click", () => {
      const eff = b.dataset.textEffect;
      store.mutateActiveProject((d) => {
        const n = d.nodes.find((item) => item.id === state.selectedNodeId);
        if (n) {
          n.textEffect = eff;
          n.shadowEnabled = eff === "shadow" || eff === "lift";
        }
      });
    });
  });
  root.querySelector("#node-effect-color")?.addEventListener("change", (e) => {
    store.mutateActiveProject((d) => {
      const n = d.nodes.find((item) => item.id === state.selectedNodeId);
      if (n) n.effectColor = e.target.value;
    });
  });
  root.querySelector("#node-curve-slider")?.addEventListener("change", (e) => {
    const val = Number(e.target.value) || 0;
    store.mutateActiveProject((d) => {
      const n = d.nodes.find((item) => item.id === state.selectedNodeId);
      if (n) n.curve = val;
    });
  });
  root.querySelector("#btn-reset-curve")?.addEventListener("click", () => {
    store.mutateActiveProject((d) => {
      const n = d.nodes.find((item) => item.id === state.selectedNodeId);
      if (n) n.curve = 0;
    });
  });

  // Photo Frame & Filter popover
  root.querySelector("#btn-frame-menu")?.addEventListener("click", (e) => {
    e.stopPropagation();
    frameMenuOpen = !frameMenuOpen;
    root.querySelector("#frame-dropdown")?.classList.toggle("open", frameMenuOpen);
  });
  root.querySelectorAll("[data-photo-frame]").forEach((b) => {
    b.addEventListener("click", () => {
      store.mutateActiveProject((d) => {
        const n = d.nodes.find((item) => item.id === state.selectedNodeId);
        if (n) n.frameKind = b.dataset.photoFrame;
      });
    });
  });
  root.querySelectorAll("[data-photo-preset]").forEach((b) => {
    b.addEventListener("click", () => {
      const preset = PHOTO_FILTER_PRESETS.find((p) => p.id === b.dataset.photoPreset);
      if (!preset) return;
      store.mutateActiveProject((d) => {
        const n = d.nodes.find((item) => item.id === state.selectedNodeId);
        if (n) n.photoFilter = { ...preset };
      });
    });
  });
  const bindPhotoSlider = (id, key) => {
    root.querySelector(id)?.addEventListener("change", (e) => {
      const val = Number(e.target.value) || 100;
      store.mutateActiveProject((d) => {
        const n = d.nodes.find((item) => item.id === state.selectedNodeId);
        if (n) {
          n.photoFilter = {
            id: "custom",
            brightness: n.photoFilter?.brightness ?? 100,
            contrast: n.photoFilter?.contrast ?? 100,
            saturate: n.photoFilter?.saturate ?? 100,
            grayscale: n.photoFilter?.grayscale ?? 0,
            sepia: n.photoFilter?.sepia ?? 0,
            [key]: val
          };
        }
      });
    });
  };
  bindPhotoSlider("#pf-bright", "brightness");
  bindPhotoSlider("#pf-contrast", "contrast");
  bindPhotoSlider("#pf-sat", "saturate");

  root.querySelector("#zoom-fit")?.addEventListener("click", () => {
    const vp = root.querySelector("#canvas-viewport");
    const fit = computeFitZoom(doc.widthMm, doc.heightMm, vp?.clientWidth || 860, vp?.clientHeight || 620);
    store.setState({ zoom: fit, panX: 0, panY: 0 });
  });
  root.querySelector("#zoom-in")?.addEventListener("click", () => {
    const vpRect = viewportEl?.getBoundingClientRect();
    if (vpRect) {
      zoomAtPoint((store.state.zoom || 0.78) * 1.18, vpRect.left + vpRect.width / 2, vpRect.top + vpRect.height / 2);
    }
  });
  root.querySelector("#zoom-out")?.addEventListener("click", () => {
    const vpRect = viewportEl?.getBoundingClientRect();
    if (vpRect) {
      zoomAtPoint((store.state.zoom || 0.78) / 1.18, vpRect.left + vpRect.width / 2, vpRect.top + vpRect.height / 2);
    }
  });
  root.querySelector("#zoom-slider")?.addEventListener("input", (e) => {
    const nextZoom = roundTo(Number(e.target.value) / 100, 3);
    const vpRect = viewportEl?.getBoundingClientRect();
    if (vpRect) {
      zoomAtPoint(nextZoom, vpRect.left + vpRect.width / 2, vpRect.top + vpRect.height / 2);
    }
  });

  // AI Audit
  root.querySelector("#btn-ask-ai")?.addEventListener("click", async () => {
    const q = root.querySelector("#ai-query")?.value.trim();
    const out = root.querySelector("#ai-reply");
    if (!q || !out) return;
    out.textContent = "Querying AgentRouter regulatory endpoint...";
    try {
      const res = await fetch("/api/ai/audit-packaging", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jurisdictionId: doc.country,
          productName: docName,
          query: q,
          documentSummary: { widthMm: doc.widthMm, heightMm: doc.heightMm, score: report.score, violations: report.violations }
        })
      });
      const data = await res.json();
      out.textContent = data.answer || data.error || "Configure AGENT_ROUTER_API_KEY in Vercel to enable live AI audits.";
    } catch {
      out.textContent = "Offline mode: deterministic 10-country compliance rules remain 100% active.";
    }
  });
}
