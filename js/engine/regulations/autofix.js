import { pdpAreaCm2, roundTo, SAFE_MARGIN_MM } from "../units.js";
import { COUNTRY_RULES } from "./countries.js";
import { BADGE_CATALOG } from "./symbols.js";
import { COUNTRY_LOCALIZATION_PRESETS, translateNodeRoleText } from "./translator.js";
import { getEffectiveTextHeightMm, getMinPtForRule, validatePackageDocument } from "./validator.js";
const RISKY_CLAIM_SUGGESTIONS = [
  { pattern: /cures?\s+(disease|cancer|diabetes|illness)/i, suggestion: "Remove unapproved disease-treatment wording" },
  { pattern: /prevents?\s+(cancer|diabetes|illness|disease)/i, suggestion: "Replace with factual nutrient content claim" },
  { pattern: /miracle\s+cure/i, suggestion: "Remove unsubstantiated marketing superlative" },
  { pattern: /fda\s+approved/i, suggestion: "FDA does not pre-approve packaged foods; remove claim" },
  { pattern: /100%\s+pure\s+organic\s+medical/i, suggestion: "Remove medical claim and keep certified organic wording only" },
  { pattern: /heilt\s+krankheiten/i, suggestion: "Remove prohibited medical claim under EU 1169/2011" },
  { pattern: /cura\s+doenças/i, suggestion: "Remove prohibited therapeutic claim under ANVISA RDC 429" },
  { pattern: /病気が治る|がん予防/i, suggestion: "Remove prohibited medical efficacy claim under CAA Japan" },
  { pattern: /治疗疾病|抗癌神效/i, suggestion: "Remove prohibited medical efficacy claim under GB 7718" }
];
function scanClaims(doc) {
  const hits = [];
  for (const node of doc.nodes) {
    if (node.type !== "text" || !node.visible) continue;
    for (const rule of RISKY_CLAIM_SUGGESTIONS) {
      const m = node.text.match(rule.pattern);
      if (m) {
        hits.push({
          nodeId: node.id,
          nodeName: node.name,
          claim: m[0],
          suggestion: rule.suggestion
        });
      }
    }
  }
  return hits;
}
function clampToSafeZone(node, doc) {
  if (node.type === "shape" && node.xMm <= 0.5 && node.yMm <= 0.5 && node.widthMm >= doc.widthMm - 1 && node.heightMm >= doc.heightMm - 1) {
    return node;
  }
  const maxWidth = Math.max(8, doc.widthMm - SAFE_MARGIN_MM * 2);
  const maxHeight = Math.max(6, doc.heightMm - SAFE_MARGIN_MM * 2);
  const widthMm = Math.min(node.widthMm, maxWidth);
  const heightMm = Math.min(node.heightMm, maxHeight);
  const xMm = roundTo(
    Math.min(Math.max(node.xMm, SAFE_MARGIN_MM), doc.widthMm - SAFE_MARGIN_MM - widthMm),
    1
  );
  const yMm = roundTo(
    Math.min(Math.max(node.yMm, SAFE_MARGIN_MM), doc.heightMm - SAFE_MARGIN_MM - heightMm),
    1
  );
  return { ...node, widthMm, heightMm, xMm, yMm };
}
function autoFixDocument(doc) {
  const rule = COUNTRY_RULES[doc.country];
  const areaCm2 = pdpAreaCm2(doc.widthMm, doc.heightMm);
  const minBodyHeightMm = rule.getMinBodyHeightMm(areaCm2);
  const minNetQtyMm = rule.getMinNetQtyHeightMm(areaCm2);
  const minBodyPt = getMinPtForRule(minBodyHeightMm, rule);
  const minNetQtyPt = getMinPtForRule(minNetQtyMm, rule);
  const fixesApplied = [];
  let nodes = doc.nodes.map((node) => {
    let next = { ...node, visible: true };
    if (next.type === "text") {
      let textNode = { ...next };
      if (textNode.role !== "decorative") {
        const reqMm = textNode.role === "net_quantity" ? minNetQtyMm : minBodyHeightMm;
        const reqPt = textNode.role === "net_quantity" ? minNetQtyPt : minBodyPt;
        const curMm = getEffectiveTextHeightMm(textNode.fontSizePt, rule);
        if (curMm + 0.02 < reqMm) {
          textNode.fontSizePt = Math.max(textNode.fontSizePt, reqPt);
          textNode.heightMm = Math.max(textNode.heightMm, roundTo(reqMm * 2.2, 1));
          fixesApplied.push(`Enlarged ${textNode.name} to ${textNode.fontSizePt}pt`);
        }
      }
      if (textNode.role === "allergen_statement" && rule.requireBoldAllergens && textNode.fontWeight === "400") {
        textNode.fontWeight = "700";
        fixesApplied.push(`Bolded allergen statement (${textNode.name})`);
      }
      if (doc.country === "US_FDA" && textNode.role === "net_quantity") {
        if (!/(oz|fl\s?oz|lb)/i.test(textNode.text) || !/(g|kg|ml|l)\b/i.test(textNode.text)) {
          const translated = translateNodeRoleText("net_quantity", doc, "US_FDA");
          if (translated) {
            textNode.text = translated;
            fixesApplied.push("Converted Net Qty to dual US + metric units");
          }
        }
      }
      if (doc.country === "IN_FSSAI" && textNode.role === "fssai_license" && !/\b\d{14}\b/.test(textNode.text)) {
        textNode.text = "FSSAI Lic. No. 10021022000148";
        fixesApplied.push("Formatted 14-digit FSSAI license number");
      }
      for (const claim of rule.forbiddenClaims) {
        if (textNode.text.toLowerCase().includes(claim.toLowerCase())) {
          textNode.text = textNode.text.replace(new RegExp(claim, "gi"), "").trim() || "Crafted with real ingredients";
          fixesApplied.push(`Removed prohibited claim "${claim}"`);
        }
      }
      next = textNode;
    }
    if (next.type === "badge") {
      if (doc.country === "BR_ANVISA" && next.badgeKind.startsWith("BR_LUPA_")) {
        if (next.panel !== "PDP" || next.yMm > doc.heightMm * 0.5) {
          next = {
            ...next,
            panel: "PDP",
            yMm: SAFE_MARGIN_MM + 2
          };
          fixesApplied.push("Moved ANVISA Lupa to top half of PDP");
        }
      }
    }
    const clamped = clampToSafeZone(next, doc);
    if (clamped.xMm !== next.xMm || clamped.yMm !== next.yMm) {
      fixesApplied.push(`Nudged "${next.name}" inside ${SAFE_MARGIN_MM}mm safe zone`);
    }
    return clamped;
  });
  const requiredBadges = rule.mandatoryPdpBadges({
    isBeverage: doc.isBeverage,
    isVegetarian: doc.isVegetarian
  });
  for (const badgeKind of requiredBadges) {
    const exists = nodes.some(
      (n) => n.type === "badge" && (n.badgeKind === badgeKind || badgeKind === "SG_NUTRI_GRADE_B" && n.badgeKind.startsWith("SG_NUTRI_GRADE_") || badgeKind === "BR_LUPA_SUGAR" && n.badgeKind.startsWith("BR_LUPA_"))
    );
    if (!exists) {
      const meta = BADGE_CATALOG[badgeKind];
      const isRightCorner = badgeKind === "IN_VEG" || badgeKind === "IN_NON_VEG" || badgeKind.startsWith("SG_NUTRI_GRADE_");
      const xMm = isRightCorner ? Math.max(SAFE_MARGIN_MM, doc.widthMm - SAFE_MARGIN_MM - meta.defaultWidthMm - 1) : SAFE_MARGIN_MM + 2;
      const yMm = badgeKind === "IN_FSSAI_LOGO" ? Math.max(SAFE_MARGIN_MM, doc.heightMm - SAFE_MARGIN_MM - meta.defaultHeightMm - 2) : SAFE_MARGIN_MM + 2;
      const newBadge = {
        id: `auto-badge-${badgeKind.toLowerCase()}-${Date.now()}`,
        type: "badge",
        panel: "PDP",
        name: meta.label,
        badgeKind,
        xMm,
        yMm,
        widthMm: meta.defaultWidthMm,
        heightMm: meta.defaultHeightMm,
        rotation: 0,
        locked: false,
        visible: true,
        opacity: 1,
        licenseNumber: badgeKind === "IN_FSSAI_LOGO" ? "10021022000148" : void 0
      };
      nodes.push(clampToSafeZone(newBadge, doc));
      fixesApplied.push(`Injected mandatory ${meta.label} on PDP`);
    }
  }
  let nextDoc = { ...doc, nodes };
  const preCheck = validatePackageDocument(nextDoc);
  const hasLangIssue = preCheck.violations.some((v) => v.category === "language");
  if (hasLangIssue) {
    nodes = nodes.map((n) => {
      if (n.type !== "text") return n;
      const translated = translateNodeRoleText(n.role, nextDoc, doc.country);
      return translated ? { ...n, text: translated } : n;
    });
    fixesApplied.push(`Localized mandatory declarations to ${rule.languageLabel}`);
  }
  const preset = COUNTRY_LOCALIZATION_PRESETS[doc.country];
  let cursorY = SAFE_MARGIN_MM + 6;
  for (const role of rule.mandatoryRoles) {
    const exists = nodes.some((n) => n.type === "text" && n.role === role);
    if (!exists) {
      const content = translateNodeRoleText(role, nextDoc, doc.country) || (role === "mrp_batch" ? preset.mrpBatchText : role === "fssai_license" ? preset.fssaiText : role === "sc_license" ? preset.scText : role === "origin_statement" ? preset.originText : `${role.replace(/_/g, " ")}: Compliant declaration`);
      const panel = role === "product_identity" || role === "net_quantity" ? "PDP" : "BACK";
      const fontSizePt = role === "net_quantity" ? Math.max(8, minNetQtyPt) : Math.max(7.5, minBodyPt);
      const newText = {
        id: `auto-role-${role}-${Date.now()}`,
        type: "text",
        panel,
        name: role.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
        text: content || `${role}: Required`,
        fontFamily: "Just Another Hand",
        fontSizePt,
        fontWeight: role === "allergen_statement" || role === "net_quantity" ? "700" : "400",
        fill: "#0F172A",
        align: "left",
        role,
        lineHeight: 1.3,
        xMm: SAFE_MARGIN_MM + 2,
        yMm: Math.min(cursorY, doc.heightMm - SAFE_MARGIN_MM - 12),
        widthMm: Math.min(72, doc.widthMm - SAFE_MARGIN_MM * 2 - 4),
        heightMm: 10,
        rotation: 0,
        locked: false,
        visible: true,
        opacity: 1
      };
      cursorY += 12;
      nodes.push(clampToSafeZone(newText, nextDoc));
      fixesApplied.push(`Added missing ${newText.name}`);
    }
  }
  if (rule.requireNutritionTable && !nodes.some((n) => n.type === "nutrition")) {
    const nutW = Math.min(58, doc.widthMm - SAFE_MARGIN_MM * 2 - 4);
    const nutH = Math.min(78, doc.heightMm - SAFE_MARGIN_MM * 2 - 4);
    const nutNode = {
      id: `auto-nutrition-${Date.now()}`,
      type: "nutrition",
      panel: "BACK",
      name: "Nutrition Facts Panel",
      xMm: doc.widthMm - SAFE_MARGIN_MM - nutW - 1,
      yMm: SAFE_MARGIN_MM + 4,
      widthMm: nutW,
      heightMm: nutH,
      rotation: 0,
      locked: false,
      visible: true,
      opacity: 1,
      accentColor: "#0F172A",
      backgroundColor: "#FFFFFF",
      textColor: "#0F172A"
    };
    nodes.push(clampToSafeZone(nutNode, nextDoc));
    fixesApplied.push(`Inserted ${rule.nutritionFormat.replace(/_/g, " ")} Nutrition Panel`);
  }
  nextDoc = {
    ...nextDoc,
    nodes,
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  return {
    document: nextDoc,
    fixesApplied: Array.from(new Set(fixesApplied))
  };
}
export {
  autoFixDocument,
  scanClaims
};
