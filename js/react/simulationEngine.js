import { COUNTRY_LIST, COUNTRY_RULES } from "../engine/regulations/countries.js";
import { mmToPt, pdpAreaCm2, roundTo } from "../engine/units.js";

/**
 * Pure simulation engine consumed by Everly Studio's React 18 Label Compliance Lab.
 * Computes physical PDP area, statutory minimum font sizes, press pixel sizes,
 * required badges, and an interactive compliance readiness checklist across all 10 markets.
 */
export function computeLabelSimulation({
  country = "IN_FSSAI",
  productName = "Aarav Masala Chips",
  widthMm = 140,
  heightMm = 190,
  dpi = 300,
  isVegetarian = true,
  isBeverage = false,
  hasAllergens = true,
  hasNetQty = true,
  hasNutrition = true,
  hasBarcode = true
} = {}) {
  const rule = COUNTRY_RULES[country] || COUNTRY_RULES.IN_FSSAI;
  const code = rule.code;
  const flagCode = rule.flagCode || "IN";
  const safeW = Math.max(40, Math.min(400, Number(widthMm) || 140));
  const safeH = Math.max(40, Math.min(400, Number(heightMm) || 190));
  const safeDpi = Math.max(72, Math.min(600, Number(dpi) || 300));

  const areaCm2 = roundTo(pdpAreaCm2(safeW, safeH), 1);
  const minBodyMm = rule.getMinBodyHeightMm(areaCm2);
  const minNetMm = rule.getMinNetQtyHeightMm(areaCm2);
  const minBodyPt = roundTo(mmToPt(minBodyMm), 1);
  const minNetPt = roundTo(mmToPt(minNetMm), 1);

  const pxW = Math.round((safeW / 25.4) * safeDpi);
  const pxH = Math.round((safeH / 25.4) * safeDpi);

  const checks = [
    {
      id: "product_name",
      label: "Product Identity / Brand Headline",
      passed: Boolean(String(productName || "").trim().length >= 2),
      detail: `${rule.authority} requires a clear product identity on the Principal Display Panel.`
    },
    {
      id: "net_qty",
      label: `Net Quantity Declaration (≥ ${minNetMm}mm / ${minNetPt}pt)`,
      passed: Boolean(hasNetQty),
      detail: `Computed from PDP area ${areaCm2} cm² (${rule.heightMetric}).`
    },
    {
      id: "nutrition",
      label: `Mandatory Nutrition Panel (${rule.nutritionFormat})`,
      passed: Boolean(hasNutrition),
      detail: `${rule.regulationCitation} nutrition declaration format.`
    },
    {
      id: "allergens",
      label: hasAllergens ? "Bold Allergen & Ingredients Statement" : "Ingredients Declaration (No Major Allergens)",
      passed: true,
      detail: hasAllergens
        ? `${rule.languageLabel}: Emphasize priority allergens clearly in bold/contrast.`
        : "Standard ingredient list in descending order of weight."
    },
    {
      id: "barcode",
      label: "Retail Barcode & Quiet Zone",
      passed: Boolean(hasBarcode),
      detail: "EAN-13 / UPC retail scan clearance inside 4mm safe zone."
    }
  ];

  // Market-specific visual marks
  const badges = [];
  if (code === "IN_FSSAI") {
    badges.push({
      code: isVegetarian ? "VEG" : "NON-VEG",
      label: isVegetarian ? "FSSAI Veg Mark" : "FSSAI Non-Veg Mark",
      tone: isVegetarian ? "emerald" : "rose"
    });
    badges.push({ code: "FSSAI", label: "14-Digit License Block", tone: "neutral" });
  } else if (code === "SG_SFA" && isBeverage) {
    badges.push({ code: "NUTRI-GRADE", label: "SFA Nutri-Grade Mark", tone: "amber" });
  } else if (code === "BR_ANVISA") {
    badges.push({ code: "ALTO EM", label: "ANVISA Front-of-Pack Seal", tone: "amber" });
  } else if (code === "CA_CFIA") {
    badges.push({ code: "EN / FR", label: "CFIA Bilingual Mandate", tone: "neutral" });
  } else if (code === "DE_EU_LMIV" || code === "UK_FSA") {
    badges.push({ code: "ALLERGENS", label: "Bold Inline Allergen Rule", tone: "emerald" });
  } else if (code === "US_FDA") {
    badges.push({ code: "FDA 21 CFR", label: "FDA Nutrition Facts", tone: "neutral" });
  } else if (code === "JP_CAA") {
    badges.push({ code: "CAA JP", label: "Japanese Statutory Box", tone: "neutral" });
  } else if (code === "AU_FSANZ") {
    badges.push({ code: "NIP / HSR", label: "FSANZ Nutrition Info", tone: "emerald" });
  } else if (code === "CN_SAMR") {
    badges.push({ code: "GB 7718", label: "SAMR Simplified Chinese", tone: "amber" });
  } else {
    badges.push({ code: flagCode, label: rule.authority, tone: "neutral" });
  }

  const passedCount = checks.filter((c) => c.passed).length;
  const score = Math.round((passedCount / checks.length) * 100);

  return {
    country: code,
    flagCode,
    countryName: rule.name,
    authority: rule.authority,
    citation: rule.regulationCitation,
    languageLabel: rule.languageLabel,
    widthMm: safeW,
    heightMm: safeH,
    dpi: safeDpi,
    pxW,
    pxH,
    areaCm2,
    minBodyMm,
    minNetMm,
    minBodyPt,
    minNetPt,
    score,
    passedCount,
    totalChecks: checks.length,
    checks,
    badges,
    countries: COUNTRY_LIST
  };
}
