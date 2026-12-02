import assert from "node:assert/strict";
import test from "node:test";
import {
  createAaravMasalaChips,
  createAlpineDarkChocolate,
  createKuroMatchaLatte,
  createSunValleyOatMilk,
  DEMO_PROJECTS
} from "./demo-projects.js";
import {
  applyBrandPaletteToDocument,
  applyFontPairingToDocument,
  BRAND_COLOR_PALETTES,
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
  MIN_LOADING_DURATION_MS,
  PACKAGING_FONTS,
  PRIMARY_NAV_PAGES,
  resolveSessionStorageTarget,
  shouldDisplayCookieBanner,
  shouldPromptToSaveLoginInfo,
  SITE_PAGES,
  TYPOGRAPHY_PAIRINGS
} from "./typography.js";
test("PACKAGING_FONTS and TYPOGRAPHY_PAIRINGS expose 22 curated fonts and 6 pairings", () => {
  assert.equal(PACKAGING_FONTS.length, 22);
  assert.equal(TYPOGRAPHY_PAIRINGS.length, 6);
  assert.equal(BRAND_COLOR_PALETTES.length, 6);
  const families = new Set(PACKAGING_FONTS.map((f) => f.family));
  assert.ok(families.has("Montserrat Alternates"));
  assert.ok(families.has("Just Another Hand"));
  assert.ok(families.has("Space Grotesk"));
  assert.ok(families.has("Instrument Serif"));
  assert.ok(families.has("Fraunces"));
  assert.ok(families.has("Syne"));
  assert.ok(families.has("Great Vibes"));
  assert.ok(families.has("Bebas Neue"));
  assert.ok(families.has("Cormorant Garamond"));
  assert.ok(families.has("Cinzel"));
  assert.ok(families.has("IBM Plex Mono"));
});
test("applyFontPairingToDocument and applyBrandPaletteToDocument update document nodes", () => {
  const doc = createAaravMasalaChips();
  const { document: updated, updatedCount, pairing } = applyFontPairingToDocument(
    doc,
    "kyoto-editorial"
  );
  assert.equal(pairing.headlineFont, "Instrument Serif");
  assert.ok(updatedCount > 0);
  const brandNode = updated.nodes.find((n) => n.type === "text" && n.role === "brand");
  assert.ok(brandNode && brandNode.type === "text");
  assert.equal(brandNode.fontFamily, "Instrument Serif");
  const ingNode = updated.nodes.find((n) => n.type === "text" && n.role === "ingredients");
  assert.ok(ingNode && ingNode.type === "text");
  assert.equal(ingNode.fontFamily, "Outfit");
  const { document: themedDoc, palette } = applyBrandPaletteToDocument(updated, "everly-obsidian");
  assert.equal(palette.background, "#08080A");
  assert.equal(themedDoc.backgroundColor, "#08080A");
  const alignedCenter = computeAlignedPositionMm(
    { xMm: 10, yMm: 10, widthMm: 40, heightMm: 20 },
    140,
    190,
    "center"
  );
  assert.equal(alignedCenter.xMm, 50);
  const alignedBottom = computeAlignedPositionMm(
    { xMm: 10, yMm: 10, widthMm: 40, heightMm: 20 },
    140,
    190,
    "bottom"
  );
  assert.equal(alignedBottom.yMm, 166);
});
test("computeCardTiltTransform, computeMagneticOffset, and computeFitZoom calculate bounded physics and viewport fit", () => {
  const rect = { left: 100, top: 100, width: 200, height: 100 };
  const topLeft = computeCardTiltTransform(100, 100, rect, 6);
  assert.equal(topLeft.rotateX, 6);
  assert.equal(topLeft.rotateY, -6);
  assert.equal(topLeft.glowXPercent, 0);
  assert.equal(topLeft.glowYPercent, 0);
  assert.equal(topLeft.artOffsetX, -10);
  assert.equal(topLeft.artOffsetY, -8);
  assert.equal(topLeft.badgeOffsetX, 6);
  assert.equal(topLeft.badgeOffsetY, 5);
  const center = computeCardTiltTransform(200, 150, rect, 6);
  assert.equal(center.rotateX, 0);
  assert.equal(center.rotateY, 0);
  assert.equal(center.glowXPercent, 50);
  assert.equal(center.glowYPercent, 50);
  assert.equal(center.artOffsetX, 0);
  assert.equal(center.badgeOffsetX, 0);
  const mag = computeMagneticOffset(220, 160, rect, 0.25);
  assert.equal(mag.x, 5);
  assert.equal(mag.y, 2.5);
  assert.equal(computeScrollProgress(250, 1250, 250), 0.25);
  assert.equal(computeScrollParallaxOffset(0, -0.08, 36), 0);
  assert.equal(computeScrollParallaxOffset(200, -0.08, 36), -16);
  assert.equal(computeScrollParallaxOffset(800, -0.08, 36), -36);
  assert.equal(
    PRIMARY_NAV_PAGES.map((p) => p.id).join(","),
    "home,jurisdictions,platform,pricing,about"
  );
  assert.equal(
    SITE_PAGES.map((p) => p.id).join(","),
    "home,jurisdictions,platform,pricing,about,sitemap,terms,privacy,login"
  );
  assert.equal(canAccessStudioWorkspace(false), false);
  assert.equal(canAccessStudioWorkspace(true), true);
  assert.equal(canViewPricingTiers(false), false);
  assert.equal(canViewPricingTiers(true), true);
  assert.equal(getAccountTierCapabilities("free", "none").badgeLabel, "STUDIO INDIE FREE");
  assert.equal(getAccountTierCapabilities("pro", "prepaid_annual").includesAutoFix, true);
  assert.equal(
    getAccountTierCapabilities("enterprise", "enterprise_contract").includesEnterprisePrepayment,
    true
  );
  assert.equal(resolveSessionStorageTarget("saved"), "local");
  assert.equal(resolveSessionStorageTarget("pending"), "session");
  assert.equal(resolveSessionStorageTarget("skipped"), "session");
  assert.equal(shouldPromptToSaveLoginInfo(false, "pending"), false);
  assert.equal(shouldPromptToSaveLoginInfo(true, "pending"), true);
  assert.equal(shouldPromptToSaveLoginInfo(true, "saved"), false);
  assert.equal(shouldPromptToSaveLoginInfo(true, "skipped"), false);
  assert.deepEqual(buildCookieConsentState("allow_all"), {
    status: "allowed_all",
    essential: true,
    sessionPersistence: true,
    calibrationTelemetry: true
  });
  assert.deepEqual(buildCookieConsentState("reject_non_essential"), {
    status: "essential_only",
    essential: true,
    sessionPersistence: false,
    calibrationTelemetry: false
  });
  assert.deepEqual(
    buildCookieConsentState("custom", { sessionPersistence: true, calibrationTelemetry: false }),
    {
      status: "custom",
      essential: true,
      sessionPersistence: true,
      calibrationTelemetry: false
    }
  );
  assert.equal(shouldDisplayCookieBanner("undecided", false), true);
  assert.equal(shouldDisplayCookieBanner("undecided", true), false);
  assert.equal(shouldDisplayCookieBanner("allowed_all", false), false);
  assert.equal(shouldDisplayCookieBanner("essential_only", false), false);
  const fit = computeFitZoom(140, 190, 920, 680);
  assert.ok(fit >= 0.7 && fit <= 0.9);
  assert.equal(MIN_LOADING_DURATION_MS, 1e4);
  assert.deepEqual(computeLoadingProgress(0), { progressPercent: 0, isComplete: false });
  assert.deepEqual(computeLoadingProgress(5e3), { progressPercent: 50, isComplete: false });
  assert.deepEqual(computeLoadingProgress(9999), { progressPercent: 100, isComplete: false });
  assert.deepEqual(computeLoadingProgress(1e4), { progressPercent: 100, isComplete: true });
  assert.equal(clampDrawerDragOffset(false, 120, 320, "left"), 120);
  assert.equal(clampDrawerDragOffset(false, -40, 320, "left"), 0);
  assert.equal(clampDrawerDragOffset(true, -90, 320, "left"), -90);
  assert.equal(clampDrawerDragOffset(false, -140, 320, "right"), -140);
  assert.equal(clampDrawerDragOffset(true, 90, 320, "right"), 90);
  assert.equal(computeDrawerDragOpenState(false, 60, "left"), true);
  assert.equal(computeDrawerDragOpenState(true, -60, "left"), false);
  assert.equal(computeDrawerDragOpenState(false, -60, "right"), true);
  assert.equal(computeDrawerDragOpenState(true, 60, "right"), false);
  assert.equal(computeDrawerDragOpenState(false, 20, "left"), false);
});
test("filterAndSortProjects filters by search query and compliance status and sorts by date, name, and compliance", () => {
  const library = [
    createAaravMasalaChips(),
    createSunValleyOatMilk(),
    createKuroMatchaLatte(),
    createAlpineDarkChocolate()
  ];
  assert.equal(DEMO_PROJECTS.length, 4);
  const byDateDesc = filterAndSortProjects(library, { sortField: "date", sortOrder: "desc" });
  assert.deepEqual(
    byDateDesc.map((e) => e.project.id),
    [
      "demo-aarav-masala-chips",
      "demo-sunvalley-oat-milk",
      "demo-kuro-matcha-latte",
      "demo-alpine-dark-chocolate"
    ]
  );
  const byDateAsc = filterAndSortProjects(library, { sortField: "date", sortOrder: "asc" });
  assert.equal(byDateAsc[0].project.id, "demo-alpine-dark-chocolate");
  assert.equal(byDateAsc[3].project.id, "demo-aarav-masala-chips");
  const byNameAsc = filterAndSortProjects(library, { sortField: "name", sortOrder: "asc" });
  assert.deepEqual(
    byNameAsc.map((e) => e.project.name),
    [
      "Aarav Masala Chips",
      "Kuro Matcha Latte",
      "Maison Noir 72% Cacao",
      "SunValley Oat Milk"
    ]
  );
  const byNameDesc = filterAndSortProjects(library, { sortField: "name", sortOrder: "desc" });
  assert.equal(byNameDesc[0].project.name, "SunValley Oat Milk");
  assert.equal(byNameDesc[3].project.name, "Aarav Masala Chips");
  const byComplianceAsc = filterAndSortProjects(library, {
    sortField: "compliance",
    sortOrder: "asc"
  });
  assert.equal(byComplianceAsc[0].project.id, "demo-alpine-dark-chocolate");
  assert.equal(byComplianceAsc[0].isCompliant, false);
  assert.ok(byComplianceAsc[0].complianceScore < 100);
  const byComplianceDesc = filterAndSortProjects(library, {
    sortField: "compliance",
    sortOrder: "desc"
  });
  assert.equal(byComplianceDesc[0].complianceScore, 100);
  assert.equal(byComplianceDesc[3].project.id, "demo-alpine-dark-chocolate");
  const searchMatcha = filterAndSortProjects(library, {
    searchQuery: "matcha",
    sortField: "date"
  });
  assert.equal(searchMatcha.length, 1);
  assert.equal(searchMatcha[0].project.id, "demo-kuro-matcha-latte");
  const searchAuthority = filterAndSortProjects(library, {
    searchQuery: "FDA",
    sortField: "date"
  });
  assert.equal(searchAuthority.length, 1);
  assert.equal(searchAuthority[0].project.id, "demo-sunvalley-oat-milk");
  const onlyNeedsReview = filterAndSortProjects(library, {
    sortField: "compliance",
    complianceFilter: "NEEDS_REVIEW"
  });
  assert.equal(onlyNeedsReview.length, 1);
  assert.equal(onlyNeedsReview[0].project.id, "demo-alpine-dark-chocolate");
  const onlyCompliant = filterAndSortProjects(library, {
    sortField: "date",
    complianceFilter: "COMPLIANT"
  });
  assert.equal(onlyCompliant.length, 3);
  assert.equal(formatProjectUpdatedDate("2026-11-17T08:30:00.000Z"), "Nov 17, 2026");
});
