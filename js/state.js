import { DEMO_PROJECTS, createBlankDieline, simulateViolation } from "./engine/demo-projects.js";
import { autoFixDocument } from "./engine/regulations/autofix.js";
import { COUNTRY_RULES } from "./engine/regulations/countries.js";
import { localizeDocumentForCountry } from "./engine/regulations/translator.js";
import {
  applyBrandPaletteToDocument,
  applyFontPairingToDocument,
  buildCookieConsentState
} from "./engine/typography.js";
import { signSessionEnvelope, verifySessionEnvelope } from "./engine/security.js";
import {
  applyCopiedStyle,
  extractNodeStyle,
  shuffleBrandPaletteOnDocument,
  tidyUpNodes
} from "./engine/canva-tools.js";
import {
  subscribeFirebaseAuth,
  signInWithGoogleAccount,
  signInWithEmailPassword,
  registerWithEmailPassword,
  sendFirebasePasswordReset,
  signOutFirebase,
  formatFirebaseAuthError
} from "./firebase.js";

const STORAGE_PROJECTS_KEY = "everly_vanilla_projects_v1";
const STORAGE_THEME_KEY = "everly_studio_theme_v1";
const STORAGE_USER_KEY = "everly_vanilla_user_v2_signed";
const STORAGE_LEGACY_USER_KEY = "everly_vanilla_user_v1";
const STORAGE_UPLOADS_KEY = "everly_vanilla_uploads_v1";
const STORAGE_CONSENT_KEY = "everly_studio_consent_v1";
const STORAGE_LEGAL_ACCEPT_KEY = "everly_studio_legal_accept_v1";
const POLICY_VERSION = "2026-12-01";

function sanitizeProjectDoc(proj, index = 0) {
  if (!proj || typeof proj !== "object") return null;
  const copy = { ...proj };

  // Repair legacy [object Object] corruption where createBlankDieline received an object
  if (copy.name && typeof copy.name === "object") {
    const nested = copy.name;
    copy.name = typeof nested.name === "string" && nested.name.trim()
      ? nested.name.trim()
      : "New Packaging Label";
    if (typeof nested.country === "string" && COUNTRY_RULES[nested.country]) {
      copy.country = nested.country;
    }
  } else if (typeof copy.name !== "string" || !copy.name.trim() || copy.name === "[object Object]") {
    copy.name = typeof copy.title === "string" && copy.title.trim()
      ? copy.title.trim()
      : `Packaging Label ${index + 1}`;
  }

  // Repair legacy autoFix / palette / fontPairing corruption where { document } got assigned onto doc
  if (copy.document && typeof copy.document === "object" && Array.isArray(copy.document.nodes)) {
    const inner = copy.document;
    delete copy.document;
    delete copy.fixesApplied;
    delete copy.updatedCount;
    delete copy.pairing;
    delete copy.palette;
    Object.assign(copy, inner);
    if (typeof copy.name === "object") {
      copy.name = copy.name?.name || `Packaging Label ${index + 1}`;
    }
  }

  if (!COUNTRY_RULES[copy.country]) {
    copy.country = "IN_FSSAI";
  }
  if (!Array.isArray(copy.nodes)) {
    copy.nodes = [];
  }
  if (!Array.isArray(copy.declaredAllergens)) {
    copy.declaredAllergens = [];
  }
  return copy;
}

function loadProjects() {
  try {
    const raw = localStorage.getItem(STORAGE_PROJECTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const sanitized = parsed.map((p, i) => sanitizeProjectDoc(p, i)).filter(Boolean);
        if (sanitized.length > 0) {
          saveProjects(sanitized);
          return sanitized;
        }
      }
    }
  } catch {
    // Fallback to demo projects
  }
  return JSON.parse(JSON.stringify(DEMO_PROJECTS));
}

function saveProjects(projects) {
  try {
    localStorage.setItem(STORAGE_PROJECTS_KEY, JSON.stringify(projects));
  } catch {
    // Ignore storage quota errors
  }
}

function loadUploads() {
  try {
    const raw = localStorage.getItem(STORAGE_UPLOADS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveUploads(uploads) {
  try {
    localStorage.setItem(STORAGE_UPLOADS_KEY, JSON.stringify(uploads.slice(0, 24)));
  } catch {
    // Ignore quota errors
  }
}

function loadTheme() {
  try {
    const saved = localStorage.getItem(STORAGE_THEME_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // Default dark
  }
  return "dark";
}

function loadSavedUser() {
  try {
    // Purge legacy unsigned profile key
    localStorage.removeItem(STORAGE_LEGACY_USER_KEY);
    const raw = localStorage.getItem(STORAGE_USER_KEY);
    if (!raw) return null;
    const verified = verifySessionEnvelope(raw);
    if (!verified || verified.uid === "google_demo") {
      localStorage.removeItem(STORAGE_USER_KEY);
      return null;
    }
    return verified;
  } catch {
    return null;
  }
}

function persistSignedUser(profile) {
  try {
    if (!profile) {
      localStorage.removeItem(STORAGE_USER_KEY);
      return;
    }
    const signed = signSessionEnvelope({
      uid: profile.uid,
      email: profile.email,
      displayName: profile.displayName,
      organization: profile.organization || "Everly Studio Workspace",
      planTier: profile.planTier || "free",
      prepaymentStatus: profile.prepaymentStatus || "none",
      authProvider: profile.authProvider === "google" || profile.authProvider === "password" ? profile.authProvider : "firebase_session"
    });
    localStorage.setItem(STORAGE_USER_KEY, signed);
  } catch {
    // Ignore quota errors
  }
}

function loadConsentRecord() {
  try {
    const raw = localStorage.getItem(STORAGE_CONSENT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.status === "string") return parsed;
    }
  } catch {
    // Default undecided
  }
  return {
    status: "undecided",
    essential: true,
    sessionPersistence: false,
    calibrationTelemetry: false,
    version: POLICY_VERSION,
    updatedAt: null
  };
}

function loadLegalAcceptance() {
  try {
    const raw = localStorage.getItem(STORAGE_LEGAL_ACCEPT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function applyTheme(theme) {
  document.documentElement.classList.toggle("dark", theme === "dark");
  try {
    localStorage.setItem(STORAGE_THEME_KEY, theme);
  } catch {
    // Ignore
  }
}

const listeners = new Set();
let toastTimer = null;

export const store = {
  state: {
    projects: loadProjects(),
    uploadedAssets: loadUploads(),
    activeProjectId: null,
    activePage: window.location.hash === "#login" ? "login" : "home",
    activePanel: "PDP",
    selectedNodeId: null,
    selectedNodeIds: [],
    copiedStyle: null,
    zoom: 0.78,
    panX: 0,
    panY: 0,
    showBleed: true,
    showSafeZone: true,
    showGrid: false,
    showRulers: false,
    customGuides: [],
    softProofCmyk: false,
    drawMode: false,
    drawTool: "pen",
    drawColor: "#08080A",
    drawSizeMm: 1.2,
    drawOpacity: 1,
    drawAutoShape: true,
    quickActionsOpen: false,
    paletteShuffleMap: {},
    lastPaletteId: "everly-obsidian",
    activeDrawerTab: "elements",
    lastDrawerTab: "elements",
    rightInspectorOpen: false,
    inspectorSections: {
      checklist: true,
      violations: true,
      metadata: false,
      nutrition: false,
      preflight: false
    },
    drawerSections: {
      shapes: true,
      packaging: true,
      stickers: true,
      textPresets: true,
      regulatoryText: true,
      fontPairings: true
    },
    elementSearch: "",
    theme: loadTheme(),
    userProfile: loadSavedUser(),
    cookieConsent: loadConsentRecord(),
    cookieBannerDismissed: false,
    cookieModalOpen: false,
    legalAcceptance: loadLegalAcceptance(),
    authBusy: false,
    authReady: false,
    pendingAction: null,
    regulationsDataset: null,
    homeCategory: "ALL",
    homePreviewCountry: "IN_FSSAI",
    calcWidthMm: 140,
    calcHeightMm: 190,
    regionFilter: "ALL",
    jurisdictionQuery: "",
    pricingBilling: "annual",
    pricingCurrency: "USD",
    pricingSeats: 1,
    pricingOpenFaq: 0,
    aboutGalleryFilter: "all",
    aboutWorkflowStep: 0,
    authMode: "signin",
    loginSubView: "credentials",
    collageSkuIndex: 0,
    authRedirectNotice: null,
    authError: null,
    resetPasswordNotice: null,
    showSsoPanel: false,
    browserVerified: false,
    clipboardNode: null,
    toastMessage: null,
    past: [],
    future: []
  },

  subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },

  notify() {
    listeners.forEach((fn) => fn(this.state));
  },

  announce(msg) {
    const el = document.getElementById("live-region");
    if (el) el.textContent = msg;
  },

  showToast(message) {
    this.state.toastMessage = message;
    this.announce(message);
    clearTimeout(toastTimer);
    const toastEl = document.getElementById("everly-toast");
    if (toastEl) {
      toastEl.textContent = message;
      toastEl.classList.add("visible");
    }
    toastTimer = setTimeout(() => {
      this.state.toastMessage = null;
      const el = document.getElementById("everly-toast");
      if (el) el.classList.remove("visible");
    }, 2600);
  },

  setState(patch) {
    Object.assign(this.state, patch);
    if ("selectedNodeId" in patch && !("selectedNodeIds" in patch)) {
      this.state.selectedNodeIds = patch.selectedNodeId ? [patch.selectedNodeId] : [];
    } else if ("selectedNodeIds" in patch && !("selectedNodeId" in patch)) {
      this.state.selectedNodeId = patch.selectedNodeIds[0] || null;
    }
    this.notify();
  },

  selectNode(nodeId, additive = false) {
    const activeDoc = this.getActiveProject();
    if (!activeDoc || !nodeId) {
      this.setState({ selectedNodeId: null, selectedNodeIds: [] });
      return;
    }

    // If format painter (Copy Style) is active, stamp style onto clicked node!
    if (this.state.copiedStyle && !additive) {
      this.applyCopiedStyleToNode(nodeId);
      return;
    }

    const clicked = activeDoc.nodes.find((n) => n.id === nodeId);
    const groupMembers = clicked?.groupId
      ? activeDoc.nodes.filter((n) => n.groupId === clicked.groupId && n.panel === this.state.activePanel && n.visible).map((n) => n.id)
      : [nodeId];

    if (additive) {
      const existing = new Set(this.state.selectedNodeIds || []);
      const allPresent = groupMembers.every((id) => existing.has(id));
      if (allPresent && existing.size > groupMembers.length) {
        groupMembers.forEach((id) => existing.delete(id));
      } else {
        groupMembers.forEach((id) => existing.add(id));
      }
      const nextIds = Array.from(existing);
      this.setState({ selectedNodeIds: nextIds, selectedNodeId: nextIds[0] || null });
    } else {
      this.setState({ selectedNodeIds: groupMembers, selectedNodeId: groupMembers[0] || null });
    }
  },

  groupSelectedNodes() {
    const ids = this.state.selectedNodeIds || [];
    if (ids.length < 2) return;
    const gid = `grp-${Date.now()}`;
    this.mutateActiveProject((d) => {
      d.nodes.forEach((n) => {
        if (ids.includes(n.id) && !n.locked) n.groupId = gid;
      });
    });
    this.showToast(`Grouped ${ids.length} elements`);
  },

  ungroupSelectedNodes() {
    const ids = this.state.selectedNodeIds || [];
    if (ids.length === 0) return;
    this.mutateActiveProject((d) => {
      d.nodes.forEach((n) => {
        if (ids.includes(n.id)) delete n.groupId;
      });
    });
    this.showToast("Ungrouped elements");
  },

  tidyUpSelectedNodes() {
    const ids = this.state.selectedNodeIds || [];
    if (ids.length < 2) {
      this.showToast("Select 2+ elements (Shift+Click) to Tidy Up");
      return;
    }
    this.mutateActiveProject((d) => {
      const targets = d.nodes.filter((n) => ids.includes(n.id));
      const patches = tidyUpNodes(targets);
      patches.forEach((p) => {
        const node = d.nodes.find((n) => n.id === p.id);
        if (node) {
          node.xMm = p.xMm;
          node.yMm = p.yMm;
        }
      });
    });
    this.showToast(`Tidied up ${ids.length} elements`);
  },

  copyStyleFromSelected() {
    const activeDoc = this.getActiveProject();
    if (!activeDoc || !this.state.selectedNodeId) return;
    const node = activeDoc.nodes.find((n) => n.id === this.state.selectedNodeId);
    if (!node) return;
    this.setState({ copiedStyle: extractNodeStyle(node) });
    this.showToast("Style copied — click another element to apply");
  },

  applyCopiedStyleToNode(targetId) {
    const style = this.state.copiedStyle;
    if (!style || !targetId) return;
    this.mutateActiveProject((d) => {
      const target = d.nodes.find((n) => n.id === targetId);
      if (target && !target.locked) applyCopiedStyle(target, style);
    });
    this.setState({ copiedStyle: null, selectedNodeId: targetId, selectedNodeIds: [targetId] });
    this.showToast("Style applied!");
  },

  addCustomGuide(orientation, posMm) {
    const guide = { id: `guide-${Date.now()}`, orientation, posMm };
    this.setState({ customGuides: [...(this.state.customGuides || []), guide] });
    this.showToast(`Added ${orientation} guide at ${posMm}mm`);
  },

  removeCustomGuide(id) {
    this.setState({ customGuides: (this.state.customGuides || []).filter((g) => g.id !== id) });
  },

  clearCustomGuides() {
    this.setState({ customGuides: [] });
    this.showToast("Cleared custom guides");
  },

  toggleTheme() {
    const next = this.state.theme === "dark" ? "light" : "dark";
    this.state.theme = next;
    applyTheme(next);
    this.notify();
  },

  toggleRightInspector() {
    this.state.rightInspectorOpen = !this.state.rightInspectorOpen;
    this.notify();
  },

  toggleLeftDrawer(tab = null) {
    if (tab) {
      if (this.state.activeDrawerTab === tab) {
        this.state.activeDrawerTab = null;
      } else {
        this.state.activeDrawerTab = tab;
        this.state.lastDrawerTab = tab;
      }
    } else if (this.state.activeDrawerTab) {
      this.state.activeDrawerTab = null;
    } else {
      this.state.activeDrawerTab = this.state.lastDrawerTab || "elements";
    }
    this.notify();
  },

  toggleInspectorSection(key) {
    this.state.inspectorSections = {
      ...this.state.inspectorSections,
      [key]: !this.state.inspectorSections[key]
    };
    this.notify();
  },

  toggleDrawerSection(key) {
    this.state.drawerSections = {
      ...this.state.drawerSections,
      [key]: !this.state.drawerSections[key]
    };
    this.notify();
  },

  navigateToPage(page) {
    this.state.activePage = page;
    this.state.authError = null;
    if (page === "login") {
      try {
        window.history.replaceState(null, "", "#login");
      } catch {
        // Ignore
      }
    } else if (window.location.hash === "#login") {
      try {
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
      } catch {
        // Ignore
      }
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
    this.notify();
  },

  getActiveProject() {
    return this.state.projects.find((p) => p.id === this.state.activeProjectId) || null;
  },

  mutateActiveProject(mutator, recordHistory = true) {
    const idx = this.state.projects.findIndex((p) => p.id === this.state.activeProjectId);
    if (idx === -1) return;
    const current = this.state.projects[idx];
    if (recordHistory) {
      this.state.past = [...this.state.past.slice(-49), JSON.parse(JSON.stringify(current))];
      this.state.future = [];
    }
    const updated = JSON.parse(JSON.stringify(current));
    mutator(updated);
    updated.updatedAt = new Date().toISOString();
    this.state.projects[idx] = updated;
    saveProjects(this.state.projects);
    this.notify();
  },

  undo() {
    if (this.state.past.length === 0) return;
    const idx = this.state.projects.findIndex((p) => p.id === this.state.activeProjectId);
    if (idx === -1) return;
    const prev = this.state.past[this.state.past.length - 1];
    this.state.past = this.state.past.slice(0, -1);
    this.state.future = [JSON.parse(JSON.stringify(this.state.projects[idx])), ...this.state.future.slice(0, 49)];
    this.state.projects[idx] = prev;
    if (this.state.selectedNodeId && !prev.nodes.some((n) => n.id === this.state.selectedNodeId)) {
      this.state.selectedNodeId = null;
    }
    saveProjects(this.state.projects);
    this.notify();
    this.showToast("Undo");
  },

  redo() {
    if (this.state.future.length === 0) return;
    const idx = this.state.projects.findIndex((p) => p.id === this.state.activeProjectId);
    if (idx === -1) return;
    const next = this.state.future[0];
    this.state.future = this.state.future.slice(1);
    this.state.past = [...this.state.past.slice(-49), JSON.parse(JSON.stringify(this.state.projects[idx]))];
    this.state.projects[idx] = next;
    saveProjects(this.state.projects);
    this.notify();
    this.showToast("Redo");
  },

  deleteNodeById(nodeId) {
    if (!nodeId) return;
    const activeDoc = this.getActiveProject();
    if (!activeDoc) return;
    const target = activeDoc.nodes.find((n) => n.id === nodeId);
    if (!target) return;
    if (target.locked) {
      this.showToast(`"${target.name}" is locked. Unlock it first to delete.`);
      return;
    }
    this.mutateActiveProject((d) => {
      d.nodes = d.nodes.filter((item) => item.id !== nodeId);
    });
    if (this.state.selectedNodeId === nodeId) {
      this.state.selectedNodeId = null;
      this.notify();
    }
    this.showToast(`Deleted "${target.name}" (Ctrl+Z to undo)`);
  },

  deleteSelectedNode() {
    const ids = (this.state.selectedNodeIds && this.state.selectedNodeIds.length > 0)
      ? this.state.selectedNodeIds
      : (this.state.selectedNodeId ? [this.state.selectedNodeId] : []);
    if (ids.length === 0) return;
    if (ids.length === 1) {
      this.deleteNodeById(ids[0]);
      return;
    }
    let deletedCount = 0;
    this.mutateActiveProject((d) => {
      const before = d.nodes.length;
      d.nodes = d.nodes.filter((item) => !(ids.includes(item.id) && !item.locked));
      deletedCount = before - d.nodes.length;
    });
    this.setState({ selectedNodeId: null, selectedNodeIds: [] });
    if (deletedCount > 0) this.showToast(`Deleted ${deletedCount} elements (Ctrl+Z to undo)`);
  },

  duplicateNodeById(nodeId) {
    if (!nodeId) return;
    let newId = null;
    this.mutateActiveProject((d) => {
      const src = d.nodes.find((item) => item.id === nodeId);
      if (!src) return;
      const copy = JSON.parse(JSON.stringify(src));
      copy.id = `node-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      copy.name = `${src.name} Copy`;
      copy.locked = false;
      copy.xMm = Math.min(d.widthMm - 10, Math.round((src.xMm + 6) * 10) / 10);
      copy.yMm = Math.min(d.heightMm - 10, Math.round((src.yMm + 6) * 10) / 10);
      d.nodes.push(copy);
      newId = copy.id;
    });
    if (newId) {
      this.state.selectedNodeId = newId;
      this.notify();
      this.showToast("Duplicated element");
    }
  },

  copySelectedNode() {
    const activeDoc = this.getActiveProject();
    if (!activeDoc || !this.state.selectedNodeId) return;
    const src = activeDoc.nodes.find((n) => n.id === this.state.selectedNodeId);
    if (!src) return;
    this.state.clipboardNode = JSON.parse(JSON.stringify(src));
    this.showToast(`Copied "${src.name}"`);
  },

  pasteClipboardNode() {
    if (!this.state.clipboardNode) return;
    let newId = null;
    this.mutateActiveProject((d) => {
      const copy = JSON.parse(JSON.stringify(this.state.clipboardNode));
      copy.id = `node-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      copy.panel = this.state.activePanel;
      copy.locked = false;
      copy.xMm = Math.min(d.widthMm - 12, Math.round((copy.xMm + 8) * 10) / 10);
      copy.yMm = Math.min(d.heightMm - 12, Math.round((copy.yMm + 8) * 10) / 10);
      d.nodes.push(copy);
      newId = copy.id;
    });
    if (newId) {
      this.state.selectedNodeId = newId;
      this.notify();
      this.showToast("Pasted element");
    }
  },

  reorderNode(nodeId, direction) {
    if (!nodeId) return;
    this.mutateActiveProject((d) => {
      const panelIndices = [];
      d.nodes.forEach((n, idx) => {
        if (n.panel === this.state.activePanel) panelIndices.push(idx);
      });
      const currentIdx = d.nodes.findIndex((n) => n.id === nodeId);
      const posInPanel = panelIndices.indexOf(currentIdx);
      if (posInPanel === -1) return;

      const [item] = d.nodes.splice(currentIdx, 1);
      if (direction === "front") {
        d.nodes.push(item);
      } else if (direction === "back") {
        // Keep full-bleed locked background at index 0 if present
        const firstNonBg = d.nodes.findIndex(
          (n) => n.panel === this.state.activePanel && !(n.locked && n.xMm <= 0.5 && n.yMm <= 0.5 && n.widthMm >= d.widthMm - 1)
        );
        d.nodes.splice(firstNonBg === -1 ? 0 : firstNonBg, 0, item);
      } else if (direction === "forward" && posInPanel < panelIndices.length - 1) {
        const nextIdx = panelIndices[posInPanel + 1];
        d.nodes.splice(nextIdx, 0, item);
      } else if (direction === "backward" && posInPanel > 0) {
        const prevIdx = panelIndices[posInPanel - 1];
        d.nodes.splice(prevIdx, 0, item);
      } else {
        d.nodes.splice(currentIdx, 0, item);
      }
    });
  },

  toggleNodeLock(nodeId) {
    if (!nodeId) return;
    this.mutateActiveProject((d) => {
      const target = d.nodes.find((n) => n.id === nodeId);
      if (target) target.locked = !target.locked;
    });
  },

  toggleNodeVisibility(nodeId) {
    if (!nodeId) return;
    this.mutateActiveProject((d) => {
      const target = d.nodes.find((n) => n.id === nodeId);
      if (target) target.visible = !target.visible;
    });
  },

  addUploadedAsset(asset) {
    this.state.uploadedAssets = [asset, ...this.state.uploadedAssets].slice(0, 24);
    saveUploads(this.state.uploadedAssets);
    this.notify();
  },

  openProject(id) {
    if (!this.state.userProfile) {
      this.state.pendingAction = { type: "open", id };
      this.state.authRedirectNotice = "Sign in with Google to open the Packaging Studio Editor.";
      this.navigateToPage("login");
      return;
    }
    this.state.activeProjectId = id;
    this.state.selectedNodeId = null;
    this.state.activePanel = "PDP";
    this.state.panX = 0;
    this.state.panY = 0;
    this.state.past = [];
    this.state.future = [];
    const proj = this.state.projects.find((p) => p.id === id);
    if (proj && typeof window !== "undefined") {
      const availW = Math.max(480, window.innerWidth - 360);
      const availH = Math.max(420, window.innerHeight - 160);
      const stageW = (proj.widthMm + 6) * (96 / 25.4);
      const stageH = (proj.heightMm + 6) * (96 / 25.4);
      const fit = Math.min(availW / stageW, availH / stageH, 0.95);
      this.state.zoom = Math.round(Math.max(0.5, Math.min(1.1, fit)) * 100) / 100;
    }
    this.notify();
  },

  createNewProject(title = "New Packaging Label", country = "IN_FSSAI") {
    if (!this.state.userProfile) {
      this.state.pendingAction = { type: "create", title, country };
      this.state.authRedirectNotice = "Sign in with Google to create a new packaging die-line.";
      this.navigateToPage("login");
      return;
    }
    const safeTitle = typeof title === "string" && title.trim() ? title.trim() : "New Packaging Label";
    const doc = createBlankDieline(safeTitle);
    if (country && COUNTRY_RULES[country] && country !== doc.country) {
      Object.assign(doc, localizeDocumentForCountry(doc, country));
    }
    this.state.projects = [doc, ...this.state.projects];
    saveProjects(this.state.projects);
    this.openProject(doc.id);
  },

  importProject(doc) {
    const clean = sanitizeProjectDoc(doc);
    if (!clean) return;
    clean.id = `imported-${Date.now()}`;
    this.state.projects = [clean, ...this.state.projects];
    saveProjects(this.state.projects);
    this.openProject(clean.id);
    this.showToast(`Imported "${clean.name}"`);
  },

  deleteProject(id) {
    this.state.projects = this.state.projects.filter((p) => p.id !== id);
    if (this.state.projects.length === 0) {
      this.state.projects = JSON.parse(JSON.stringify(DEMO_PROJECTS));
    }
    saveProjects(this.state.projects);
    if (this.state.activeProjectId === id) {
      this.state.activeProjectId = null;
    }
    this.notify();
    this.showToast("Removed project");
  },

  closeToLauncher() {
    this.state.activeProjectId = null;
    this.state.selectedNodeId = null;
    this.notify();
  },

  autoFixActive() {
    let appliedCount = 0;
    this.mutateActiveProject((doc) => {
      const result = autoFixDocument(doc);
      if (result?.document) {
        Object.assign(doc, result.document);
        appliedCount = result.fixesApplied?.length || 0;
      }
    });
    this.showToast(
      appliedCount > 0
        ? `Auto-Fix applied ${appliedCount} compliance fixes!`
        : "Packaging is already 100% compliant."
    );
  },

  simulateViolationActive() {
    this.mutateActiveProject((doc) => {
      const broken = simulateViolation(doc);
      Object.assign(doc, broken);
    });
    this.state.rightInspectorOpen = true;
    this.state.inspectorSections.violations = true;
    this.notify();
    this.showToast("Simulated common compliance violations.");
  },

  switchActiveCountry(countryCode) {
    if (!COUNTRY_RULES[countryCode]) return;
    this.mutateActiveProject((doc) => {
      const localized = localizeDocumentForCountry(doc, countryCode);
      Object.assign(doc, localized);
    });
    this.showToast(`Switched jurisdiction to ${COUNTRY_RULES[countryCode].name}`);
  },

  resizeActiveDocument({ widthMm, heightMm, dpi, displayUnit, scaleArtwork = false }) {
    const nextW = Math.round(Math.max(10, Math.min(1200, Number(widthMm) || 120)) * 10) / 10;
    const nextH = Math.round(Math.max(10, Math.min(1200, Number(heightMm) || 170)) * 10) / 10;
    const nextDpi = Math.round(Math.max(36, Math.min(1200, Number(dpi) || 300)));
    const safeUnit = ["px", "mm", "cm", "in"].includes(displayUnit) ? displayUnit : "px";

    this.mutateActiveProject((doc) => {
      const oldW = doc.widthMm || 120;
      const oldH = doc.heightMm || 170;
      const rx = nextW / oldW;
      const ry = nextH / oldH;
      const rAvg = Math.min(rx, ry);

      doc.widthMm = nextW;
      doc.heightMm = nextH;
      doc.dpi = nextDpi;
      doc.displayUnit = safeUnit;

      for (const node of doc.nodes) {
        const isFullBg = node.type === "shape" && node.xMm <= 1 && node.yMm <= 1 && node.widthMm >= oldW - 2 && node.heightMm >= oldH - 2;
        if (isFullBg) {
          node.xMm = 0;
          node.yMm = 0;
          node.widthMm = nextW;
          node.heightMm = nextH;
        } else if (scaleArtwork) {
          const keepAspect = node.type === "badge" || node.type === "image" || (node.type === "shape" && node.shapeKind === "circle");
          node.xMm = Math.round(node.xMm * rx * 10) / 10;
          node.yMm = Math.round(node.yMm * ry * 10) / 10;
          node.widthMm = Math.max(4, Math.round(node.widthMm * (keepAspect ? rAvg : rx) * 10) / 10);
          node.heightMm = Math.max(2, Math.round(node.heightMm * (keepAspect ? rAvg : ry) * 10) / 10);
          if (node.type === "text" && node.fontSizePt) {
            node.fontSizePt = Math.max(4, Math.min(96, Math.round(node.fontSizePt * rAvg * 10) / 10));
          }
          if (node.type === "drawing" && Array.isArray(node.pointsMm)) {
            node.pointsMm = node.pointsMm.map((v, i) => Math.round(v * (i % 2 === 0 ? rx : ry) * 100) / 100);
          }
        }
      }
    });

    if (typeof window !== "undefined") {
      const availW = Math.max(480, window.innerWidth - 360);
      const availH = Math.max(420, window.innerHeight - 160);
      const stageW = (nextW + 6) * (96 / 25.4);
      const stageH = (nextH + 6) * (96 / 25.4);
      const fit = Math.min(availW / stageW, availH / stageH, 0.95);
      this.setState({ zoom: Math.round(Math.max(0.25, Math.min(1.2, fit)) * 100) / 100, panX: 0, panY: 0 });
    }
    const pxW = Math.round((nextW / 25.4) * nextDpi);
    const pxH = Math.round((nextH / 25.4) * nextDpi);
    this.showToast(`Resized canvas to ${pxW}×${pxH} px (${nextW}×${nextH} mm @ ${nextDpi} DPI)`);
  },

  applyFontPairing(pairingId) {
    let pairingName = "";
    this.mutateActiveProject((doc) => {
      const result = applyFontPairingToDocument(doc, pairingId);
      if (result?.document) {
        Object.assign(doc, result.document);
        pairingName = result.pairing?.name || "";
      }
    });
    if (pairingName) this.showToast(`Applied font pairing: ${pairingName}`);
  },

  applyBrandPalette(paletteId, forceShuffle = false) {
    const targetId = paletteId || this.state.lastPaletteId || "everly-obsidian";
    const prevIdx = this.state.paletteShuffleMap?.[targetId];
    const nextIdx = (forceShuffle || this.state.lastPaletteId === targetId) && prevIdx !== undefined
      ? (prevIdx + 1) % 4
      : 0;

    let paletteName = "";
    this.mutateActiveProject((doc) => {
      const result = nextIdx === 0
        ? applyBrandPaletteToDocument(doc, targetId)
        : shuffleBrandPaletteOnDocument(doc, targetId, nextIdx);
      if (result?.document) {
        Object.assign(doc, result.document);
        paletteName = result.palette?.name || "";
      }
    });
    this.state.lastPaletteId = targetId;
    this.state.paletteShuffleMap = { ...this.state.paletteShuffleMap, [targetId]: nextIdx };
    if (paletteName) {
      this.showToast(nextIdx === 0 ? `Applied palette: ${paletteName}` : `Shuffled ${paletteName} (${nextIdx + 1}/4)`);
    }
  },

  setCookieConsent(decision, custom = null) {
    const base = buildCookieConsentState(decision, custom);
    const record = {
      ...base,
      version: POLICY_VERSION,
      updatedAt: new Date().toISOString()
    };
    this.state.cookieConsent = record;
    this.state.cookieModalOpen = false;
    this.state.cookieBannerDismissed = false;
    try {
      localStorage.setItem(STORAGE_CONSENT_KEY, JSON.stringify(record));
    } catch {
      // Ignore storage errors
    }
    this.notify();
    this.showToast("Saved privacy & storage preferences");
  },

  recordLegalAcceptance(email = "") {
    const rec = {
      acceptedTermsVersion: POLICY_VERSION,
      acceptedPrivacyVersion: POLICY_VERSION,
      acceptedAt: new Date().toISOString(),
      accountEmail: String(email || "").slice(0, 254)
    };
    this.state.legalAcceptance = rec;
    try {
      localStorage.setItem(STORAGE_LEGAL_ACCEPT_KEY, JSON.stringify(rec));
    } catch {
      // Ignore
    }
  },

  exportAllUserData() {
    const payload = {
      exportedAt: new Date().toISOString(),
      policyVersion: POLICY_VERSION,
      notice: "Personal workspace data export (data portability). Stored locally in your browser except Firebase Auth/Firestore profile metadata.",
      userProfile: this.state.userProfile
        ? {
            uid: this.state.userProfile.uid,
            email: this.state.userProfile.email,
            displayName: this.state.userProfile.displayName,
            organization: this.state.userProfile.organization,
            planTier: this.state.userProfile.planTier,
            authProvider: this.state.userProfile.authProvider
          }
        : null,
      cookieConsent: this.state.cookieConsent,
      legalAcceptance: this.state.legalAcceptance,
      projectCount: this.state.projects.length,
      projects: this.state.projects,
      uploadedAssetCount: this.state.uploadedAssets.length,
      uploadedAssetNames: this.state.uploadedAssets.map((a) => a.name)
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `everly-studio-my-data-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    this.showToast("Exported your personal workspace data (.json)");
  },

  async eraseAllLocalData() {
    await signOutFirebase();
    try {
      [
        STORAGE_PROJECTS_KEY,
        STORAGE_THEME_KEY,
        STORAGE_USER_KEY,
        STORAGE_LEGACY_USER_KEY,
        STORAGE_UPLOADS_KEY,
        STORAGE_CONSENT_KEY,
        STORAGE_LEGAL_ACCEPT_KEY
      ].forEach((k) => localStorage.removeItem(k));
      sessionStorage.clear();
    } catch {
      // Ignore
    }
    this.state.userProfile = null;
    this.state.activeProjectId = null;
    this.state.selectedNodeId = null;
    this.state.selectedNodeIds = [];
    this.state.projects = JSON.parse(JSON.stringify(DEMO_PROJECTS));
    this.state.uploadedAssets = [];
    this.state.legalAcceptance = null;
    this.state.cookieConsent = loadConsentRecord();
    this.state.cookieModalOpen = false;
    this.navigateToPage("home");
    this.showToast("All local workspace data erased and signed out");
  },

  completeSignIn(profile) {
    this.state.userProfile = profile;
    this.state.authBusy = false;
    this.state.authRedirectNotice = null;
    this.state.authError = null;
    persistSignedUser(profile);

    const pending = this.state.pendingAction;
    this.state.pendingAction = null;
    if (pending?.type === "open") {
      this.openProject(pending.id);
      this.showToast(`Signed in as ${profile.displayName}`);
      return;
    }
    if (pending?.type === "create") {
      this.createNewProject(pending.title, pending.country);
      this.showToast(`Signed in as ${profile.displayName}`);
      return;
    }

    if (this.state.activePage === "login") {
      this.navigateToPage("home");
    } else {
      this.notify();
    }
    this.showToast(`Signed in as ${profile.displayName}`);
  },

  initAuth() {
    void subscribeFirebaseAuth((profile, fromRedirect) => {
      this.state.authReady = true;
      if (profile) {
        const wasSignedOut = !this.state.userProfile || this.state.userProfile.uid !== profile.uid;
        this.state.userProfile = profile;
        persistSignedUser(profile);
        if (fromRedirect || (wasSignedOut && this.state.activePage === "login")) {
          this.completeSignIn(profile);
          return;
        }
      } else if (this.state.userProfile && this.state.userProfile.authProvider !== "local_offline") {
        // Clear cached Firebase profile when Firebase reports signed out
        this.state.userProfile = null;
        persistSignedUser(null);
      }
      this.notify();
    });
  },

  async signInWithGoogle() {
    this.setState({ authBusy: true, authError: null });
    try {
      const profile = await signInWithGoogleAccount();
      if (profile) {
        this.completeSignIn(profile);
      }
    } catch (err) {
      this.setState({
        authBusy: false,
        authError: formatFirebaseAuthError(err, "google")
      });
    }
  },

  async signInWithEmail(email, password) {
    this.setState({ authBusy: true, authError: null });
    try {
      const profile = await signInWithEmailPassword(email, password);
      this.completeSignIn(profile);
    } catch (err) {
      this.setState({
        authBusy: false,
        authError: formatFirebaseAuthError(err, "signin")
      });
    }
  },

  async registerWithEmail({ email, password, displayName, organization }) {
    this.setState({ authBusy: true, authError: null });
    try {
      const profile = await registerWithEmailPassword({ email, password, displayName, organization });
      this.completeSignIn(profile);
    } catch (err) {
      this.setState({
        authBusy: false,
        authError: formatFirebaseAuthError(err, "register")
      });
    }
  },

  async sendPasswordReset(email) {
    this.setState({ authBusy: true, authError: null, resetPasswordNotice: null });
    try {
      await sendFirebasePasswordReset(email);
    } catch {
      // Always respond identically to avoid account enumeration
    }
    this.setState({
      authBusy: false,
      resetPasswordNotice: "If an account is associated with that email address, password reset instructions have been sent."
    });
  },

  async signOutUser() {
    await signOutFirebase();
    this.state.userProfile = null;
    this.state.activeProjectId = null;
    this.state.selectedNodeId = null;
    this.state.selectedNodeIds = [];
    persistSignedUser(null);
    this.navigateToPage("login");
    this.showToast("Signed out");
  },

  async loadRegulationsDataset() {
    try {
      const res = await fetch("/data/regulations_2026.json");
      if (res.ok) {
        const json = await res.json();
        this.state.regulationsDataset = json;
        this.notify();
      }
    } catch {
      // Ignore
    }
  }
};
