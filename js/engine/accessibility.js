import { roundTo } from "./units.js";
const UI_FONT_SCALE_OPTIONS = [
  { id: "compact", label: "Compact", percent: 90, rootPx: 14.4 },
  { id: "default", label: "Default", percent: 100, rootPx: 16 },
  { id: "large", label: "Large", percent: 115, rootPx: 18.4 },
  { id: "xlarge", label: "Extra Large", percent: 130, rootPx: 20.8 }
];
const DEFAULT_ACCESSIBILITY_PREFS = {
  uiFontScale: "default",
  highContrast: false,
  reducedMotion: false,
  readableFont: false,
  screenReaderAnnouncements: true,
  focusOutlinesAlways: false
};
const STORAGE_A11Y_KEY = "everly_studio_a11y_v1";
function getUiFontScaleMeta(scale) {
  return UI_FONT_SCALE_OPTIONS.find((opt) => opt.id === scale) ?? UI_FONT_SCALE_OPTIONS[1];
}
function stepUiFontScale(current, direction) {
  const idx = UI_FONT_SCALE_OPTIONS.findIndex((opt) => opt.id === current);
  const safeIdx = idx >= 0 ? idx : 1;
  const nextIdx = direction === "up" ? Math.min(UI_FONT_SCALE_OPTIONS.length - 1, safeIdx + 1) : Math.max(0, safeIdx - 1);
  return UI_FONT_SCALE_OPTIONS[nextIdx].id;
}
function loadAccessibilityPrefs() {
  if (typeof window === "undefined") return DEFAULT_ACCESSIBILITY_PREFS;
  const prefersReduced = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  try {
    const raw = window.localStorage.getItem(STORAGE_A11Y_KEY);
    if (!raw) {
      return {
        ...DEFAULT_ACCESSIBILITY_PREFS,
        reducedMotion: prefersReduced
      };
    }
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_ACCESSIBILITY_PREFS,
      ...parsed
    };
  } catch {
    return DEFAULT_ACCESSIBILITY_PREFS;
  }
}
function saveAccessibilityPrefs(prefs) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_A11Y_KEY, JSON.stringify(prefs));
  } catch {
  }
}
function applyAccessibilityToDom(prefs) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const scaleMeta = getUiFontScaleMeta(prefs.uiFontScale);
  root.style.fontSize = `${scaleMeta.rootPx}px`;
  root.classList.toggle("a11y-high-contrast", prefs.highContrast);
  root.classList.toggle("a11y-reduced-motion", prefs.reducedMotion);
  root.classList.toggle("a11y-readable-font", prefs.readableFont);
  root.classList.toggle("a11y-focus-always", prefs.focusOutlinesAlways);
  saveAccessibilityPrefs(prefs);
}
function describeNodeForScreenReader(node, rule, report) {
  const coords = `at X ${roundTo(node.xMm, 1)} millimeters, Y ${roundTo(node.yMm, 1)} millimeters, size ${roundTo(node.widthMm, 1)} by ${roundTo(node.heightMm, 1)} millimeters`;
  const lockState = node.locked ? "locked" : "unlocked";
  const nodeViolations = report?.violations.filter((v) => v.nodeId === node.id) ?? [];
  const issueNote = nodeViolations.length > 0 ? `Warning: ${nodeViolations.map((v) => v.title).join("; ")}.` : "";
  if (node.type === "text") {
    return `${node.name}, text element, ${node.fontFamily} ${node.fontSizePt} points, content "${node.text}", ${coords}, ${lockState}. ${issueNote}`.trim();
  }
  if (node.type === "image") {
    return `${node.name}, product artwork image, ${coords}, ${lockState}. ${issueNote}`.trim();
  }
  if (node.type === "badge") {
    return `${node.name}, regulatory symbol, ${coords}, ${lockState}. ${issueNote}`.trim();
  }
  if (node.type === "nutrition") {
    const market = rule ? rule.shortLabel : "Regulatory";
    return `${node.name}, ${market} nutrition facts table, ${coords}, ${lockState}. ${issueNote}`.trim();
  }
  if (node.type === "barcode") {
    return `${node.name}, ${node.format.toUpperCase()} barcode value ${node.value}, ${coords}, ${lockState}. ${issueNote}`.trim();
  }
  return `${node.name}, ${node.shapeKind} shape, ${coords}, ${lockState}. ${issueNote}`.trim();
}
export {
  DEFAULT_ACCESSIBILITY_PREFS,
  UI_FONT_SCALE_OPTIONS,
  applyAccessibilityToDom,
  describeNodeForScreenReader,
  getUiFontScaleMeta,
  loadAccessibilityPrefs,
  saveAccessibilityPrefs,
  stepUiFontScale
};
