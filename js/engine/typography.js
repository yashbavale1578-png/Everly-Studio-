import { COUNTRY_RULES } from "./regulations/countries.js";
import { validatePackageDocument } from "./regulations/validator.js";
import { roundTo, SAFE_MARGIN_MM } from "./units.js";
const PACKAGING_FONTS = [
  {
    family: "Space Grotesk",
    label: "Space Grotesk",
    category: "Display",
    sampleText: "PRECISION ENGINEERED",
    badge: "Tech Display",
    recommendedRoles: ["brand", "product_identity", "net_quantity"]
  },
  {
    family: "Instrument Serif",
    label: "Instrument Serif",
    category: "Editorial Serif",
    sampleText: "Single Origin Reserve",
    badge: "Editorial",
    recommendedRoles: ["brand", "product_identity", "decorative"]
  },
  {
    family: "Fraunces",
    label: "Fraunces",
    category: "Editorial Serif",
    sampleText: "Small-Batch Roasted",
    badge: "Artisan Serif",
    recommendedRoles: ["brand", "product_identity", "decorative"]
  },
  {
    family: "Playfair Display",
    label: "Playfair Display",
    category: "Editorial Serif",
    sampleText: "EST. 1924 BOTANICALS",
    badge: "Heritage",
    recommendedRoles: ["brand", "product_identity"]
  },
  {
    family: "Cormorant Garamond",
    label: "Cormorant Garamond",
    category: "Editorial Serif",
    sampleText: "Grand Cru Harvest",
    badge: "Fine Serif",
    recommendedRoles: ["brand", "product_identity", "decorative"]
  },
  {
    family: "DM Serif Display",
    label: "DM Serif Display",
    category: "Editorial Serif",
    sampleText: "Estate Bottled Purity",
    badge: "High Contrast",
    recommendedRoles: ["brand", "product_identity"]
  },
  {
    family: "Abril Fatface",
    label: "Abril Fatface",
    category: "Editorial Serif",
    sampleText: "RESERVE NO. 09",
    badge: "Poster Serif",
    recommendedRoles: ["brand", "product_identity"]
  },
  {
    family: "Syne",
    label: "Syne",
    category: "Display",
    sampleText: "BOLD CRAFTSMANSHIP",
    badge: "Avant-Garde",
    recommendedRoles: ["brand", "product_identity"]
  },
  {
    family: "Bebas Neue",
    label: "Bebas Neue",
    category: "Display",
    sampleText: "COLD BREW NITRO",
    badge: "Tall Impact",
    recommendedRoles: ["brand", "product_identity", "net_quantity"]
  },
  {
    family: "Oswald",
    label: "Oswald",
    category: "Display",
    sampleText: "HIGH PROTEIN BLEND",
    badge: "Condensed",
    recommendedRoles: ["product_identity", "net_quantity", "allergen_statement"]
  },
  {
    family: "Archivo Black",
    label: "Archivo Black",
    category: "Display",
    sampleText: "CRUNCHY MASALA",
    badge: "Heavy Headline",
    recommendedRoles: ["brand", "product_identity"]
  },
  {
    family: "Righteous",
    label: "Righteous",
    category: "Display",
    sampleText: "CRAFT SODA POP",
    badge: "Retro Display",
    recommendedRoles: ["brand", "product_identity"]
  },
  {
    family: "Cinzel",
    label: "Cinzel",
    category: "Script & Luxury",
    sampleText: "IMPERIAL APOTHECARY",
    badge: "Roman Luxury",
    recommendedRoles: ["brand", "product_identity"]
  },
  {
    family: "Great Vibes",
    label: "Great Vibes",
    category: "Script & Luxury",
    sampleText: "Everly Signature",
    badge: "Calligraphy",
    recommendedRoles: ["brand", "decorative"]
  },
  {
    family: "Pacifico",
    label: "Pacifico",
    category: "Script & Luxury",
    sampleText: "Handcrafted Batch",
    badge: "Brush Script",
    recommendedRoles: ["brand", "decorative"]
  },
  {
    family: "Montserrat Alternates",
    label: "Montserrat Alternates",
    category: "Modern Sans",
    sampleText: "PRIMARY PACKAGING STUDIO",
    badge: "Studio Primary",
    recommendedRoles: ["brand", "product_identity", "ingredients"]
  },
  {
    family: "Just Another Hand",
    label: "Just Another Hand",
    category: "Script & Luxury",
    sampleText: "Handwritten Atelier Reserve",
    badge: "Studio Secondary",
    recommendedRoles: ["brand", "decorative", "origin_statement"]
  },
  {
    family: "Outfit",
    label: "Outfit",
    category: "Modern Sans",
    sampleText: "Clean Geometric Clarity",
    badge: "Geometric",
    recommendedRoles: ["product_identity", "ingredients", "origin_statement"]
  },
  {
    family: "Plus Jakarta Sans",
    label: "Plus Jakarta Sans",
    category: "Modern Sans",
    sampleText: "Calibrated Regulatory Sans",
    badge: "Clean Sans",
    recommendedRoles: ["ingredients", "allergen_statement", "manufacturer_info"]
  },
  {
    family: "Montserrat",
    label: "Montserrat",
    category: "Modern Sans",
    sampleText: "EXPORT GRADE NUTRITION",
    badge: "Versatile Sans",
    recommendedRoles: ["product_identity", "ingredients", "manufacturer_info"]
  },
  {
    family: "JetBrains Mono",
    label: "JetBrains Mono",
    category: "Monospace",
    sampleText: "BATCH 2026-11 \xB7 NET 150G",
    badge: "Technical Mono",
    recommendedRoles: ["net_quantity", "mrp_batch", "fssai_license", "sc_license"]
  },
  {
    family: "IBM Plex Mono",
    label: "IBM Plex Mono",
    category: "Monospace",
    sampleText: "LOT #8841 \xB7 ISO COATED V2",
    badge: "Industrial Mono",
    recommendedRoles: ["net_quantity", "mrp_batch", "fssai_license", "sc_license"]
  }
];
const TYPOGRAPHY_PAIRINGS = [
  {
    id: "cupertino-pro",
    name: "Cupertino Pro",
    subtitle: "Space Grotesk + Plus Jakarta Sans + JetBrains Mono",
    headlineFont: "Space Grotesk",
    bodyFont: "Plus Jakarta Sans",
    monoFont: "JetBrains Mono",
    previewHeadline: "ULTRA CLEAN EXPORT",
    previewSubline: "Precision-calibrated nutrition & allergen hierarchy",
    previewMono: "NET WT 150G \xB7 ISO COATED V2"
  },
  {
    id: "kyoto-editorial",
    name: "Kyoto Editorial",
    subtitle: "Instrument Serif + Outfit + JetBrains Mono",
    headlineFont: "Instrument Serif",
    bodyFont: "Outfit",
    monoFont: "JetBrains Mono",
    previewHeadline: "Ceremonial First Harvest",
    previewSubline: "Stone-milled Uji green tea \xB7 Shade grown 21 days",
    previewMono: "LOT JP-884 \xB7 300 DPI PROOF"
  },
  {
    id: "artisan-apothecary",
    name: "Artisan Reserve",
    subtitle: "Fraunces + Plus Jakarta Sans + JetBrains Mono",
    headlineFont: "Fraunces",
    bodyFont: "Plus Jakarta Sans",
    monoFont: "JetBrains Mono",
    previewHeadline: "Stone-Ground Heritage",
    previewSubline: "Hand-selected whole spices & cold-pressed oils",
    previewMono: "FSSAI 10021022000148 \xB7 100/100"
  },
  {
    id: "avant-garde-craft",
    name: "Avant-Garde Craft",
    subtitle: "Syne + Outfit + JetBrains Mono",
    headlineFont: "Syne",
    bodyFont: "Outfit",
    monoFont: "JetBrains Mono",
    previewHeadline: "MODERN BOTANICALS",
    previewSubline: "Plant-based oat barista blend \xB7 Zero added sugar",
    previewMono: "946 ML (1 QT) \xB7 FDA 21 CFR"
  },
  {
    id: "everly-signature",
    name: "Everly Signature",
    subtitle: "Great Vibes + Cormorant Garamond + IBM Plex Mono",
    headlineFont: "Great Vibes",
    bodyFont: "Cormorant Garamond",
    monoFont: "IBM Plex Mono",
    previewHeadline: "Everly Atelier Edition",
    previewSubline: "Bespoke botanical formulation \xB7 Small-batch reserve",
    previewMono: "EDITION 01 \xB7 300 DPI CMYK"
  },
  {
    id: "beverage-impact",
    name: "Beverage Impact",
    subtitle: "Bebas Neue + Montserrat + IBM Plex Mono",
    headlineFont: "Bebas Neue",
    bodyFont: "Montserrat",
    monoFont: "IBM Plex Mono",
    previewHeadline: "NITRO COLD BREW",
    previewSubline: "Triple-filtered arabica \xB7 Zero sugar \xB7 250 mL",
    previewMono: "250 ML \xB7 EAN 8901491101837"
  }
];
const BRAND_COLOR_PALETTES = [
  {
    id: "everly-obsidian",
    name: "Everly Obsidian & Cream",
    background: "#08080A",
    accent: "#EDEBE0",
    primaryText: "#EDEBE0",
    secondaryText: "#D6D3C4",
    badgeFill: "#18181C"
  },
  {
    id: "everly-ivory",
    name: "Everly Ivory & Ink",
    background: "#FCFAFD",
    accent: "#08080A",
    primaryText: "#08080A",
    secondaryText: "#27272A",
    badgeFill: "#EDEBE0"
  },
  {
    id: "terracotta-spice",
    name: "Terracotta Spice",
    background: "#FFF7ED",
    accent: "#C2410C",
    primaryText: "#431407",
    secondaryText: "#7C2D12",
    badgeFill: "#FFEDD5"
  },
  {
    id: "matcha-botanical",
    name: "Matcha Botanical",
    background: "#F0FDF4",
    accent: "#15803D",
    primaryText: "#052E16",
    secondaryText: "#14532D",
    badgeFill: "#DCFCE7"
  },
  {
    id: "nordic-oat",
    name: "Nordic Oat",
    background: "#F8FAFC",
    accent: "#0369A1",
    primaryText: "#0F172A",
    secondaryText: "#334155",
    badgeFill: "#E0F2FE"
  },
  {
    id: "royal-reserve",
    name: "Royal Reserve",
    background: "#FAF5FF",
    accent: "#6D28D9",
    primaryText: "#2E1065",
    secondaryText: "#4C1D95",
    badgeFill: "#F3E8FF"
  }
];
function applyFontPairingToDocument(doc, pairingId) {
  const pairing = TYPOGRAPHY_PAIRINGS.find((p) => p.id === pairingId) ?? TYPOGRAPHY_PAIRINGS[0];
  const cloned = JSON.parse(JSON.stringify(doc));
  let updatedCount = 0;
  for (const node of cloned.nodes) {
    if (node.type !== "text") continue;
    const textNode = node;
    if (textNode.role === "brand" || textNode.role === "product_identity") {
      textNode.fontFamily = pairing.headlineFont;
      updatedCount += 1;
    } else if (textNode.role === "mrp_batch" || textNode.role === "fssai_license" || textNode.role === "sc_license") {
      textNode.fontFamily = pairing.monoFont;
      updatedCount += 1;
    } else {
      textNode.fontFamily = pairing.bodyFont;
      updatedCount += 1;
    }
  }
  cloned.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
  return { document: cloned, updatedCount, pairing };
}
function applyBrandPaletteToDocument(doc, paletteId) {
  const palette = BRAND_COLOR_PALETTES.find((p) => p.id === paletteId) ?? BRAND_COLOR_PALETTES[0];
  const cloned = JSON.parse(JSON.stringify(doc));
  cloned.backgroundColor = palette.background;
  cloned.accentColor = palette.accent;
  for (const node of cloned.nodes) {
    if (node.type === "text") {
      const t = node;
      if (t.role === "brand" || t.role === "product_identity") {
        t.fill = palette.primaryText;
      } else {
        t.fill = palette.secondaryText;
      }
    } else if (node.type === "shape") {
      const s = node;
      const isFullBg = s.xMm <= 1 && s.yMm <= 1 && s.widthMm >= cloned.widthMm - 2;
      if (isFullBg) {
        s.fill = palette.background;
      } else if (s.shapeKind === "pill" || s.shapeKind === "star" || s.shapeKind === "hexagon") {
        s.fill = palette.accent;
      } else {
        s.fill = palette.badgeFill;
      }
    } else if (node.type === "nutrition") {
      node.accentColor = palette.accent;
    }
  }
  cloned.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
  return { document: cloned, palette };
}
function computeAlignedPositionMm(node, docWidthMm, docHeightMm, alignment) {
  let xMm = node.xMm;
  let yMm = node.yMm;
  switch (alignment) {
    case "left":
      xMm = SAFE_MARGIN_MM;
      break;
    case "center":
      xMm = roundTo((docWidthMm - node.widthMm) / 2, 2);
      break;
    case "right":
      xMm = roundTo(Math.max(SAFE_MARGIN_MM, docWidthMm - SAFE_MARGIN_MM - node.widthMm), 2);
      break;
    case "top":
      yMm = SAFE_MARGIN_MM;
      break;
    case "middle":
      yMm = roundTo((docHeightMm - node.heightMm) / 2, 2);
      break;
    case "bottom":
      yMm = roundTo(Math.max(SAFE_MARGIN_MM, docHeightMm - SAFE_MARGIN_MM - node.heightMm), 2);
      break;
  }
  return { xMm, yMm };
}
function computeCardTiltTransform(clientX, clientY, rect, maxDeg = 8) {
  if (rect.width <= 0 || rect.height <= 0) {
    return {
      rotateX: 0,
      rotateY: 0,
      glowXPercent: 50,
      glowYPercent: 50,
      glareAngleDeg: 135,
      artOffsetX: 0,
      artOffsetY: 0,
      badgeOffsetX: 0,
      badgeOffsetY: 0
    };
  }
  const relX = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  const relY = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));
  const normX = (relX - 0.5) * 2;
  const normY = (relY - 0.5) * 2;
  const rotateY = roundTo(normX * maxDeg, 2) || 0;
  const rotateX = roundTo(-normY * maxDeg, 2) || 0;
  const glowXPercent = roundTo(relX * 100, 1) || 0;
  const glowYPercent = roundTo(relY * 100, 1) || 0;
  const glareAngleDeg = roundTo(Math.atan2(normY, normX) * (180 / Math.PI) + 90, 1) || 0;
  const artOffsetX = roundTo(normX * 10, 2) || 0;
  const artOffsetY = roundTo(normY * 8, 2) || 0;
  const badgeOffsetX = roundTo(-normX * 6, 2) || 0;
  const badgeOffsetY = roundTo(-normY * 5, 2) || 0;
  return {
    rotateX,
    rotateY,
    glowXPercent,
    glowYPercent,
    glareAngleDeg,
    artOffsetX,
    artOffsetY,
    badgeOffsetX,
    badgeOffsetY
  };
}
function computeMagneticOffset(clientX, clientY, rect, strength = 0.22) {
  if (rect.width <= 0 || rect.height <= 0) return { x: 0, y: 0 };
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  const dx = (clientX - centerX) * strength;
  const dy = (clientY - centerY) * strength;
  return {
    x: roundTo(Math.max(-10, Math.min(10, dx)), 2),
    y: roundTo(Math.max(-10, Math.min(10, dy)), 2)
  };
}
function computeScrollProgress(scrollTop, scrollHeight, clientHeight) {
  const maxScroll = scrollHeight - clientHeight;
  if (maxScroll <= 0) return 0;
  return roundTo(Math.min(1, Math.max(0, scrollTop / maxScroll)), 4);
}
function computeFitZoom(docWidthMm, docHeightMm, viewportWidthPx = 920, viewportHeightPx = 680) {
  const stageW = (docWidthMm + 6) * (96 / 25.4);
  const stageH = (docHeightMm + 6) * (96 / 25.4);
  if (stageW <= 0 || stageH <= 0) return 0.85;
  const ratioX = (viewportWidthPx - 96) / stageW;
  const ratioY = (viewportHeightPx - 96) / stageH;
  const raw = Math.min(ratioX, ratioY, 1.05);
  return roundTo(Math.min(1.5, Math.max(0.55, raw)), 2);
}
const SITE_PAGES = [
  {
    id: "home",
    label: "Home",
    title: "Packaging & Regulatory Compliance Studio",
    requiresAuthForAction: false,
    category: "Core Platform"
  },
  {
    id: "jurisdictions",
    label: "Jurisdictions",
    title: "10 Global Regulatory Frameworks",
    requiresAuthForAction: false,
    category: "Core Platform"
  },
  {
    id: "platform",
    label: "Platform",
    title: "Pre-Press & Compliance Engine Architecture",
    requiresAuthForAction: false,
    category: "Core Platform"
  },
  {
    id: "pricing",
    label: "Pricing",
    title: "Plans for CPG Brands & Pre-Press Teams",
    requiresAuthForAction: true,
    category: "Account & Licensing"
  },
  {
    id: "about",
    label: "About Us",
    title: "Mission, Engineering Principles & Contact",
    requiresAuthForAction: false,
    category: "Core Platform"
  },
  {
    id: "sitemap",
    label: "Sitemap",
    title: "Complete Everly Studio Directory & Access Matrix",
    requiresAuthForAction: false,
    category: "Legal & Directory"
  },
  {
    id: "terms",
    label: "Terms & Conditions",
    title: "Terms of Use, Regulatory Disclaimer & Intellectual Property",
    requiresAuthForAction: false,
    category: "Legal & Directory"
  },
  {
    id: "privacy",
    label: "Privacy Policy",
    title: "Firebase Authentication, Data Governance & Security Policy",
    requiresAuthForAction: false,
    category: "Legal & Directory"
  },
  {
    id: "login",
    label: "Account Sign In",
    title: "Firebase Authentication & Studio License Portal",
    requiresAuthForAction: false,
    category: "Account & Licensing"
  }
];
const PRIMARY_NAV_PAGES = SITE_PAGES.slice(0, 5);
function canAccessStudioWorkspace(isAuthenticated) {
  return Boolean(isAuthenticated);
}
function canViewPricingTiers(isAuthenticated) {
  return Boolean(isAuthenticated);
}
function getAccountTierCapabilities(planTier, prepaymentStatus = "none") {
  if (planTier === "enterprise") {
    return {
      tierId: "enterprise",
      badgeLabel: "ENTERPRISE PRE-PRESS",
      billingSummary: prepaymentStatus === "enterprise_contract" ? "Enterprise Prepayment Active \xB7 Multi-Seat Pre-Press SLA" : "Enterprise Tier \xB7 Firebase Provisioned",
      maxCustomProjects: "Unlimited",
      includesAutoFix: true,
      includesCmykPreFlightGate: true,
      includesEnterprisePrepayment: true
    };
  }
  if (planTier === "pro") {
    return {
      tierId: "pro",
      badgeLabel: "CPG BRAND PRO",
      billingSummary: prepaymentStatus === "prepaid_annual" || prepaymentStatus === "active" ? "Pro Tier Active \xB7 Annual Firebase Provisioned" : "Pro Tier \xB7 Firebase Provisioned",
      maxCustomProjects: "Unlimited",
      includesAutoFix: true,
      includesCmykPreFlightGate: false,
      includesEnterprisePrepayment: false
    };
  }
  return {
    tierId: "free",
    badgeLabel: "STUDIO INDIE FREE",
    billingSummary: "Free Tier \xB7 Standard Single-SKU Evaluation",
    maxCustomProjects: 3,
    includesAutoFix: false,
    includesCmykPreFlightGate: false,
    includesEnterprisePrepayment: false
  };
}
function resolveSessionStorageTarget(choice) {
  return choice === "saved" ? "local" : "session";
}
function shouldPromptToSaveLoginInfo(isAuthenticated, choice) {
  return Boolean(isAuthenticated) && choice === "pending";
}
function buildCookieConsentState(decision, custom) {
  if (decision === "allow_all") {
    return {
      status: "allowed_all",
      essential: true,
      sessionPersistence: true,
      calibrationTelemetry: true
    };
  }
  if (decision === "reject_non_essential") {
    return {
      status: "essential_only",
      essential: true,
      sessionPersistence: false,
      calibrationTelemetry: false
    };
  }
  return {
    status: "custom",
    essential: true,
    sessionPersistence: Boolean(custom?.sessionPersistence),
    calibrationTelemetry: Boolean(custom?.calibrationTelemetry)
  };
}
function shouldDisplayCookieBanner(status, dismissedForTab) {
  return status === "undecided" && !dismissedForTab;
}
function computeScrollParallaxOffset(scrollY, speed = -0.06, maxOffsetPx = 36) {
  if (!Number.isFinite(scrollY) || scrollY <= 0 || speed === 0) return 0;
  const raw = scrollY * speed;
  return roundTo(Math.max(-maxOffsetPx, Math.min(maxOffsetPx, raw)), 2) || 0;
}
const MIN_LOADING_DURATION_MS = 1e4;
function computeLoadingProgress(elapsedMs, minDurationMs = MIN_LOADING_DURATION_MS) {
  if (minDurationMs <= 0) {
    return { progressPercent: 100, isComplete: true };
  }
  const clamped = Math.max(0, Math.min(minDurationMs, elapsedMs));
  const progressPercent = roundTo(clamped / minDurationMs * 100, 1);
  return {
    progressPercent,
    isComplete: elapsedMs >= minDurationMs
  };
}
function clampDrawerDragOffset(isOpen, deltaX, widthPx, side) {
  if (!Number.isFinite(deltaX) || widthPx <= 0) return 0;
  if (side === "left") {
    return isOpen ? Math.max(-widthPx, Math.min(0, deltaX)) : Math.max(0, Math.min(widthPx, deltaX));
  }
  return isOpen ? Math.max(0, Math.min(widthPx, deltaX)) : Math.max(-widthPx, Math.min(0, deltaX));
}
function computeDrawerDragOpenState(isOpen, deltaX, side, thresholdPx = 48) {
  if (!Number.isFinite(deltaX)) return isOpen;
  if (side === "left") {
    if (!isOpen && deltaX >= thresholdPx) return true;
    if (isOpen && deltaX <= -thresholdPx) return false;
    return isOpen;
  }
  if (!isOpen && deltaX <= -thresholdPx) return true;
  if (isOpen && deltaX >= thresholdPx) return false;
  return isOpen;
}
function formatProjectUpdatedDate(isoString) {
  const parsed = Date.parse(isoString);
  if (!Number.isFinite(parsed)) return "Nov 2026";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC"
  }).format(new Date(parsed));
}
function filterAndSortProjects(projects, query) {
  const normalizedSearch = (query.searchQuery ?? "").trim().toLowerCase();
  const complianceFilter = query.complianceFilter ?? "ALL";
  const defaultOrder = query.sortField === "name" ? "asc" : "desc";
  const sortOrder = query.sortOrder ?? defaultOrder;
  const evaluated = projects.map((project) => {
    const effectiveCountry = query.previewCountries?.[project.id] ?? project.country;
    const simulatedDoc = effectiveCountry === project.country ? project : { ...project, country: effectiveCountry };
    const report = validatePackageDocument(simulatedDoc);
    const errorCount = report.violations.filter((v) => v.severity === "error").length;
    const warningCount = report.violations.filter((v) => v.severity === "warning").length;
    const isCompliant = errorCount === 0 && report.score === 100;
    const parsedTime = Date.parse(project.updatedAt);
    const updatedTimestampMs = Number.isFinite(parsedTime) ? parsedTime : 0;
    return {
      project,
      effectiveCountry,
      report,
      complianceScore: report.score,
      errorCount,
      warningCount,
      isCompliant,
      updatedTimestampMs
    };
  });
  const filtered = evaluated.filter((entry) => {
    if (complianceFilter === "COMPLIANT" && !entry.isCompliant) {
      return false;
    }
    if (complianceFilter === "NEEDS_REVIEW" && entry.isCompliant && entry.warningCount === 0) {
      return false;
    }
    if (!normalizedSearch) {
      return true;
    }
    const rule = COUNTRY_RULES[entry.effectiveCountry];
    const searchableFields = [
      entry.project.name,
      entry.project.sku,
      entry.effectiveCountry,
      rule?.name ?? "",
      rule?.authority ?? "",
      rule?.shortLabel ?? "",
      rule?.flagCode ?? "",
      entry.project.declaredAllergens.join(" "),
      entry.isCompliant ? "compliant pass 100%" : "violation warning review error"
    ].join(" ").toLowerCase();
    return searchableFields.includes(normalizedSearch);
  });
  const sorted = [...filtered].sort((a, b) => {
    const direction = sortOrder === "asc" ? 1 : -1;
    if (query.sortField === "name") {
      const nameCmp = a.project.name.localeCompare(b.project.name, void 0, {
        sensitivity: "base"
      });
      if (nameCmp !== 0) return nameCmp * direction;
      return b.updatedTimestampMs - a.updatedTimestampMs;
    }
    if (query.sortField === "compliance") {
      if (a.complianceScore !== b.complianceScore) {
        return (a.complianceScore - b.complianceScore) * direction;
      }
      if (a.errorCount !== b.errorCount) {
        return (b.errorCount - a.errorCount) * direction;
      }
      if (a.warningCount !== b.warningCount) {
        return (b.warningCount - a.warningCount) * direction;
      }
      if (a.updatedTimestampMs !== b.updatedTimestampMs) {
        return b.updatedTimestampMs - a.updatedTimestampMs;
      }
      return a.project.name.localeCompare(b.project.name, void 0, { sensitivity: "base" });
    }
    if (a.updatedTimestampMs !== b.updatedTimestampMs) {
      return (a.updatedTimestampMs - b.updatedTimestampMs) * direction;
    }
    return a.project.name.localeCompare(b.project.name, void 0, { sensitivity: "base" });
  });
  return sorted;
}
export {
  BRAND_COLOR_PALETTES,
  MIN_LOADING_DURATION_MS,
  PACKAGING_FONTS,
  PRIMARY_NAV_PAGES,
  SITE_PAGES,
  TYPOGRAPHY_PAIRINGS,
  applyBrandPaletteToDocument,
  applyFontPairingToDocument,
  buildCookieConsentState,
  canAccessStudioWorkspace,
  canViewPricingTiers,
  clampDrawerDragOffset,
  computeAlignedPositionMm,
  computeCardTiltTransform,
  computeDrawerDragOpenState,
  computeFitZoom,
  computeLoadingProgress,
  computeMagneticOffset,
  computeScrollParallaxOffset,
  computeScrollProgress,
  filterAndSortProjects,
  formatProjectUpdatedDate,
  getAccountTierCapabilities,
  resolveSessionStorageTarget,
  shouldDisplayCookieBanner,
  shouldPromptToSaveLoginInfo
};
