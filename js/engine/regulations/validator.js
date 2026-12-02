import {
  pdpAreaCm2,
  ptToMm,
  ptToXHeightMm,
  roundTo,
  SAFE_MARGIN_MM,
  xHeightMmToPt,
  mmToPt
} from "../units.js";
import { COUNTRY_RULES } from "./countries.js";
import { BADGE_CATALOG } from "./symbols.js";
function getEffectiveTextHeightMm(pt, rule) {
  if (rule.heightMetric === "x_height_mm") {
    return ptToXHeightMm(pt);
  }
  return ptToMm(pt);
}
function getMinPtForRule(minHeightMm, rule) {
  const raw = rule.heightMetric === "x_height_mm" ? xHeightMmToPt(minHeightMm) : mmToPt(minHeightMm);
  return Math.ceil(raw * 10) / 10;
}
function isFullBleedBackdrop(node, doc) {
  return node.type === "shape" && node.xMm <= 0.5 && node.yMm <= 0.5 && node.widthMm >= doc.widthMm - 1 && node.heightMm >= doc.heightMm - 1;
}
function validatePackageDocument(doc) {
  const rule = COUNTRY_RULES[doc.country];
  const areaCm2 = roundTo(pdpAreaCm2(doc.widthMm, doc.heightMm), 1);
  const minBodyHeightMm = rule.getMinBodyHeightMm(areaCm2);
  const minNetQtyMm = rule.getMinNetQtyHeightMm(areaCm2);
  const minBodyPt = getMinPtForRule(minBodyHeightMm, rule);
  const minNetQtyPt = getMinPtForRule(minNetQtyMm, rule);
  const visibleNodes = doc.nodes.filter((n) => n.visible);
  const textNodes = visibleNodes.filter((n) => n.type === "text");
  const badgeNodes = visibleNodes.filter((n) => n.type === "badge");
  const violations = [];
  for (const node of visibleNodes) {
    if (isFullBleedBackdrop(node, doc)) continue;
    const minX = SAFE_MARGIN_MM;
    const minY = SAFE_MARGIN_MM;
    const maxX = doc.widthMm - SAFE_MARGIN_MM;
    const maxY = doc.heightMm - SAFE_MARGIN_MM;
    const tolerance = 0.25;
    if (node.xMm < minX - tolerance || node.yMm < minY - tolerance || node.xMm + node.widthMm > maxX + tolerance || node.yMm + node.heightMm > maxY + tolerance) {
      violations.push({
        id: `safe-zone-${node.id}`,
        ruleId: "SAFE_ZONE_BOUNDARY",
        severity: "error",
        category: "safe_zone",
        title: `"${node.name}" crosses 4mm safe zone`,
        description: `Element on ${node.panel} extends within the ${SAFE_MARGIN_MM}mm trim margin and risks die-cut clipping.`,
        citation: `${rule.authority} Print Safe Margin`,
        nodeId: node.id,
        panel: node.panel,
        fixable: true,
        fixActionLabel: "Nudge inside safe zone"
      });
    }
  }
  for (const t of textNodes) {
    if (t.role === "decorative") continue;
    const actualMm = roundTo(getEffectiveTextHeightMm(t.fontSizePt, rule), 2);
    const requiredMm = t.role === "net_quantity" ? minNetQtyMm : minBodyHeightMm;
    const requiredPt = t.role === "net_quantity" ? minNetQtyPt : minBodyPt;
    if (actualMm + 0.02 < requiredMm) {
      violations.push({
        id: `font-size-${t.id}`,
        ruleId: t.role === "net_quantity" ? "MIN_NET_QTY_HEIGHT" : "MIN_BODY_HEIGHT",
        severity: "error",
        category: "typography",
        title: `${t.name} below ${requiredMm}mm minimum`,
        description: `Current size ${t.fontSizePt}pt (${actualMm}mm) is smaller than the ${requiredMm}mm (${requiredPt}pt) legal floor for ${areaCm2} cm\xB2 PDP.`,
        citation: rule.regulationCitation,
        nodeId: t.id,
        panel: t.panel,
        fixable: true,
        fixActionLabel: `Resize to ${requiredPt}pt`
      });
    }
  }
  const missingRoles = rule.mandatoryRoles.filter(
    (role) => !textNodes.some((t) => t.role === role && t.text.trim().length > 0)
  );
  for (const role of missingRoles) {
    violations.push({
      id: `missing-role-${role}`,
      ruleId: `MANDATORY_ROLE_${role.toUpperCase()}`,
      severity: "error",
      category: "typography",
      title: `Missing ${role.replace(/_/g, " ")}`,
      description: `${rule.shortLabel} requires a visible ${role.replace(/_/g, " ")} declaration.`,
      citation: rule.regulationCitation,
      fixable: true,
      fixActionLabel: `Insert ${role.replace(/_/g, " ")}`
    });
  }
  const requiredBadges = rule.mandatoryPdpBadges({
    isBeverage: doc.isBeverage,
    isVegetarian: doc.isVegetarian
  });
  for (const badgeKind of requiredBadges) {
    const found = badgeNodes.find(
      (b) => b.badgeKind === badgeKind || badgeKind === "SG_NUTRI_GRADE_B" && b.badgeKind.startsWith("SG_NUTRI_GRADE_") || badgeKind === "BR_LUPA_SUGAR" && b.badgeKind.startsWith("BR_LUPA_")
    );
    if (!found) {
      violations.push({
        id: `missing-badge-${badgeKind}`,
        ruleId: `MANDATORY_BADGE_${badgeKind}`,
        severity: "error",
        category: "symbols",
        title: `Missing ${BADGE_CATALOG[badgeKind].label}`,
        description: `${rule.shortLabel} mandates ${BADGE_CATALOG[badgeKind].label} on the Principal Display Panel (PDP).`,
        citation: rule.regulationCitation,
        panel: "PDP",
        fixable: true,
        fixActionLabel: `Add ${BADGE_CATALOG[badgeKind].label}`
      });
    } else if (found.panel !== "PDP") {
      violations.push({
        id: `badge-panel-${found.id}`,
        ruleId: "BADGE_MUST_BE_ON_PDP",
        severity: "error",
        category: "symbols",
        title: `${BADGE_CATALOG[found.badgeKind].label} must be on PDP`,
        description: `Front-of-pack regulatory symbol must appear on the front Principal Display Panel.`,
        citation: rule.regulationCitation,
        nodeId: found.id,
        panel: found.panel,
        fixable: true,
        fixActionLabel: "Move to PDP"
      });
    } else if (doc.country === "BR_ANVISA" && found.badgeKind.startsWith("BR_LUPA_") && found.yMm > doc.heightMm * 0.5) {
      violations.push({
        id: `br-lupa-top-${found.id}`,
        ruleId: "BR_LUPA_TOP_HALF",
        severity: "error",
        category: "symbols",
        title: "ANVISA Lupa must sit in top half of PDP",
        description: 'RDC 429/2020 mandates the "ALTO EM" magnifying glass on the upper half of the front panel.',
        citation: rule.regulationCitation,
        nodeId: found.id,
        panel: "PDP",
        fixable: true,
        fixActionLabel: "Move to top half"
      });
    }
  }
  const hasNutrition = visibleNodes.some((n) => n.type === "nutrition");
  if (rule.requireNutritionTable && !hasNutrition) {
    violations.push({
      id: "missing-nutrition-table",
      ruleId: "MANDATORY_NUTRITION_TABLE",
      severity: "error",
      category: "nutrition",
      title: `Missing ${rule.nutritionFormat.replace(/_/g, " ")} Nutrition Table`,
      description: `${rule.shortLabel} requires a compliant nutrition declaration panel.`,
      citation: rule.regulationCitation,
      panel: "BACK",
      fixable: true,
      fixActionLabel: "Insert Nutrition Table"
    });
  }
  if (doc.declaredAllergens.length > 0 && rule.requireBoldAllergens) {
    const allergenNodes = textNodes.filter((t) => t.role === "allergen_statement");
    const hasBoldAllergen = allergenNodes.some(
      (t) => t.fontWeight === "700" || t.fontWeight === "600"
    );
    if (allergenNodes.length > 0 && !hasBoldAllergen) {
      violations.push({
        id: "allergen-not-bold",
        ruleId: "ALLERGEN_EMPHASIS",
        severity: "error",
        category: "allergens",
        title: "Allergens must be visually emphasized (Bold)",
        description: `${rule.shortLabel} requires declared allergens (${doc.declaredAllergens.join(", ")}) to be bolded or clearly emphasized.`,
        citation: rule.regulationCitation,
        nodeId: allergenNodes[0].id,
        panel: allergenNodes[0].panel,
        fixable: true,
        fixActionLabel: "Bold allergen text"
      });
    }
  }
  const combinedText = textNodes.map((t) => t.text).join(" ");
  const langMatch = rule.languagePatterns.some((re) => re.test(combinedText));
  if (!langMatch) {
    violations.push({
      id: `language-mismatch-${doc.country}`,
      ruleId: "MANDATORY_LANGUAGE",
      severity: "error",
      category: "language",
      title: `Missing ${rule.languageLabel} declarations`,
      description: rule.languageHint,
      citation: rule.regulationCitation,
      fixable: true,
      fixActionLabel: `Translate to ${rule.languageLabel}`
    });
  }
  if (doc.country === "US_FDA") {
    const netNode = textNodes.find((t) => t.role === "net_quantity");
    if (netNode && (!/(oz|fl\s?oz|lb)/i.test(netNode.text) || !/(g|kg|ml|l)\b/i.test(netNode.text))) {
      violations.push({
        id: "us-dual-net-qty",
        ruleId: "US_DUAL_NET_QTY",
        severity: "error",
        category: "typography",
        title: "Net Quantity requires dual US + Metric units",
        description: "21 CFR 101.7 requires both US customary (oz / fl oz) and metric (g / mL) net contents.",
        citation: "21 CFR 101.7",
        nodeId: netNode.id,
        panel: netNode.panel,
        fixable: true,
        fixActionLabel: "Add dual units"
      });
    }
  }
  if (doc.country === "IN_FSSAI") {
    const fssaiNode = textNodes.find((t) => t.role === "fssai_license");
    if (fssaiNode && !/\b\d{14}\b/.test(fssaiNode.text)) {
      violations.push({
        id: "in-fssai-14-digits",
        ruleId: "IN_FSSAI_14_DIGITS",
        severity: "warning",
        category: "symbols",
        title: "FSSAI License must be 14 digits",
        description: "FSSAI 2020 mandates a valid 14-digit license number on the packaging.",
        citation: rule.regulationCitation,
        nodeId: fssaiNode.id,
        panel: fssaiNode.panel,
        fixable: true,
        fixActionLabel: "Format 14-digit license"
      });
    }
  }
  const lowerCombined = combinedText.toLowerCase();
  for (const claim of rule.forbiddenClaims) {
    if (lowerCombined.includes(claim.toLowerCase())) {
      violations.push({
        id: `claim-${claim}`,
        ruleId: "PROHIBITED_HEALTH_CLAIM",
        severity: "error",
        category: "claims",
        title: `Prohibited claim detected: "${claim}"`,
        description: `Unapproved medicinal or disease-prevention claims are illegal on food packaging under ${rule.shortLabel}.`,
        citation: rule.regulationCitation,
        fixable: true,
        fixActionLabel: "Remove claim"
      });
    }
  }
  const totalChecks = 6;
  const categoriesFailed = new Set(violations.filter((v) => v.severity === "error").map((v) => v.category));
  const passedChecks = Math.max(0, totalChecks - categoriesFailed.size);
  const errorPenalty = violations.filter((v) => v.severity === "error").length * 14;
  const warningPenalty = violations.filter((v) => v.severity === "warning").length * 5;
  const score = violations.length === 0 ? 100 : Math.max(12, 100 - errorPenalty - warningPenalty);
  const checksSummary = [
    {
      key: "typography",
      label: "Typography & Min mm",
      passed: !violations.some((v) => v.category === "typography" && v.severity === "error"),
      detail: `Body >= ${minBodyHeightMm}mm (${minBodyPt}pt) \xB7 Net Qty >= ${minNetQtyMm}mm`
    },
    {
      key: "symbols",
      label: "Mandatory Symbols",
      passed: !violations.some((v) => v.category === "symbols" && v.severity === "error"),
      detail: requiredBadges.length > 0 ? requiredBadges.map((b) => BADGE_CATALOG[b].label).join(", ") : "No FOP symbol mandated"
    },
    {
      key: "safe_zone",
      label: "4mm Safe Zone",
      passed: !violations.some((v) => v.category === "safe_zone"),
      detail: `${SAFE_MARGIN_MM}mm inset on ${doc.widthMm}x${doc.heightMm}mm trim`
    },
    {
      key: "nutrition",
      label: "Nutrition Format",
      passed: !violations.some((v) => v.category === "nutrition"),
      detail: rule.nutritionFormat.replace(/_/g, " ")
    },
    {
      key: "allergens",
      label: "Allergen Bolding",
      passed: !violations.some((v) => v.category === "allergens"),
      detail: doc.declaredAllergens.length > 0 ? doc.declaredAllergens.join(", ") : "None declared"
    },
    {
      key: "language",
      label: "Language & Claims",
      passed: !violations.some((v) => v.category === "language" || v.category === "claims"),
      detail: rule.languageLabel
    }
  ];
  return {
    score,
    passedChecks,
    totalChecks,
    pdpAreaCm2: areaCm2,
    minBodyHeightMm,
    minBodyPt,
    minNetQtyMm,
    violations,
    checksSummary
  };
}
export {
  getEffectiveTextHeightMm,
  getMinPtForRule,
  validatePackageDocument
};
