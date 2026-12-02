import { COUNTRY_RULES } from "./countries.js";
const COUNTRY_LOCALIZATION_PRESETS = {
  IN_FSSAI: {
    netQuantity: "NET QTY: 150 g",
    ingredientsPrefix: "Ingredients:",
    allergenPrefix: "CONTAINS:",
    manufacturerText: "Mktd & Mfg by Everly Foods Pvt. Ltd., Pune 411001. Customer Care: care@everlyfoods.in",
    mrpBatchText: "MRP \u20B960.00 (Incl. of all taxes) \xB7 Batch No. EV26A \xB7 Mfg: 11/2026 \xB7 Use By: 05/2027",
    fssaiText: "FSSAI Lic. No. 10021022000148"
  },
  US_FDA: {
    netQuantity: "NET WT 5.3 OZ (150 g)",
    ingredientsPrefix: "Ingredients:",
    allergenPrefix: "CONTAINS:",
    manufacturerText: "Distributed by Everly Foods Inc., Austin, TX 78701 USA"
  },
  AU_FSANZ: {
    netQuantity: "Net Weight 150 g",
    ingredientsPrefix: "Ingredients:",
    allergenPrefix: "CONTAINS:",
    manufacturerText: "Imported by Everly ANZ Pty Ltd, Sydney NSW 2000, Australia",
    originText: "Made in Australia from at least 95% Australian ingredients"
  },
  DE_EU_LMIV: {
    netQuantity: "Nettof\xFCllmenge: 150 g",
    ingredientsPrefix: "Zutaten:",
    allergenPrefix: "ALLERGENE: ENTH\xC4LT",
    manufacturerText: "Hergestellt f\xFCr Everly Europe GmbH, Friedrichstr. 114, 10117 Berlin, Deutschland. Mindestens haltbar bis: 05/2027"
  },
  UK_FSA: {
    netQuantity: "Net Weight 150 g e",
    ingredientsPrefix: "Ingredients:",
    allergenPrefix: "ALLERGY ADVICE: For allergens see ingredients in BOLD. CONTAINS:",
    manufacturerText: "UK FBO: Everly UK Ltd, 24 King William St, London EC4R 9AT"
  },
  CA_CFIA: {
    netQuantity: "NET WT / POIDS NET 150 g",
    ingredientsPrefix: "Ingredients / Ingr\xE9dients:",
    allergenPrefix: "CONTAINS / CONTIENT:",
    manufacturerText: "Imported by / Import\xE9 par Everly Canada Inc., Toronto, ON M5V 2T6"
  },
  JP_CAA: {
    netQuantity: "\u5185\u5BB9\u91CF: 150g",
    ingredientsPrefix: "\u539F\u6750\u6599\u540D:",
    allergenPrefix: "\u30A2\u30EC\u30EB\u30AE\u30FC\u7269\u8CEA(28\u54C1\u76EE\u4E2D):",
    manufacturerText: "\u8CA9\u58F2\u8005: \u30A8\u30D0\u30EA\u30FC\u30D5\u30FC\u30BA\u682A\u5F0F\u4F1A\u793E \u6771\u4EAC\u90FD\u6E2F\u533A\u516D\u672C\u67281-6-1 \u8CDE\u5473\u671F\u9650: 2027.05"
  },
  BR_ANVISA: {
    netQuantity: "PESO L\xCDQUIDO 150 g",
    ingredientsPrefix: "Ingredientes:",
    allergenPrefix: "AL\xC9RGICOS: CONT\xC9M",
    manufacturerText: "Importado por Everly Brasil Alimentos Ltda., S\xE3o Paulo - SP. CNPJ 12.345.678/0001-90"
  },
  SG_SFA: {
    netQuantity: "Net Weight 150 g",
    ingredientsPrefix: "Ingredients:",
    allergenPrefix: "CONTAINS:",
    manufacturerText: "Imported by Everly Singapore Pte. Ltd., 10 Marina Blvd, Singapore 018983"
  },
  CN_SAMR: {
    netQuantity: "\u51C0\u542B\u91CF: 150\u514B (150 g)",
    ingredientsPrefix: "\u914D\u6599\u8868:",
    allergenPrefix: "\u81F4\u654F\u7269\u8D28\u63D0\u793A: \u542B\u6709",
    manufacturerText: "\u751F\u4EA7\u5546: \u7231\u552F\u5229\u98DF\u54C1\u6709\u9650\u516C\u53F8 \u4E0A\u6D77\u5E02\u6D66\u4E1C\u65B0\u533A\u5F20\u6C5F\u8DEF88\u53F7 \u4FDD\u8D28\u671F: 12\u4E2A\u6708",
    scText: "\u98DF\u54C1\u751F\u4EA7\u8BB8\u53EF\u8BC1\u7F16\u53F7: SC10431011500128"
  }
};
const ALLERGEN_TRANSLATIONS = {
  IN_FSSAI: {},
  US_FDA: {},
  AU_FSANZ: {},
  DE_EU_LMIV: { milk: "MILCH", soy: "SOJA", wheat: "WEIZEN", oats: "HAFER", oat: "HAFER", sesame: "SESAM", peanut: "ERDNUSS", gluten: "GLUTEN" },
  UK_FSA: {},
  CA_CFIA: { milk: "MILK / LAIT", soy: "SOY / SOYA", wheat: "WHEAT / BL\xC9", oats: "OATS / AVOINE", oat: "OATS / AVOINE", sesame: "SESAME / S\xC9SAME" },
  JP_CAA: { milk: "\u4E73\u6210\u5206", soy: "\u5927\u8C46", wheat: "\u5C0F\u9EA6", oats: "\u30AA\u30FC\u30C4\u9EA6", oat: "\u30AA\u30FC\u30C4\u9EA6", sesame: "\u3054\u307E", peanut: "\u843D\u82B1\u751F" },
  BR_ANVISA: { milk: "LEITE", soy: "SOJA", wheat: "TRIGO", oats: "AVEIA", oat: "AVEIA", sesame: "GERGELIM", gluten: "GL\xDATEN" },
  SG_SFA: {},
  CN_SAMR: { milk: "\u4E73\u5236\u54C1", soy: "\u5927\u8C46", wheat: "\u5C0F\u9EA6", oats: "\u71D5\u9EA6", oat: "\u71D5\u9EA6", sesame: "\u829D\u9EBB", peanut: "\u82B1\u751F" }
};
function translateAllergens(allergens, country) {
  if (allergens.length === 0) return "None";
  const map = ALLERGEN_TRANSLATIONS[country];
  return allergens.map((a) => {
    const key = a.trim().toLowerCase();
    return map[key] || a.toUpperCase();
  }).join(", ");
}
function translateNodeRoleText(role, doc, targetCountry) {
  const preset = COUNTRY_LOCALIZATION_PRESETS[targetCountry];
  const isLiquid = doc.isBeverage;
  const metricMatch = doc.nodes.filter((n) => n.type === "text" && n.role === "net_quantity").map((n) => n.text.match(/(\d+(?:\.\d+)?)\s*(g|kg|ml|l)/i)).find(Boolean);
  const qtyVal = metricMatch ? Number(metricMatch[1]) : isLiquid ? 330 : 150;
  const qtyUnit = metricMatch ? metricMatch[2] : isLiquid ? "mL" : "g";
  switch (role) {
    case "net_quantity": {
      if (targetCountry === "US_FDA") {
        const oz = isLiquid ? (qtyVal / 29.5735).toFixed(1) : (qtyVal / 28.3495).toFixed(1);
        const usUnit = isLiquid ? "FL OZ" : "OZ";
        return `NET WT ${oz} ${usUnit} (${qtyVal} ${qtyUnit})`;
      }
      if (targetCountry === "DE_EU_LMIV") return `Nettof\xFCllmenge: ${qtyVal} ${qtyUnit}`;
      if (targetCountry === "CA_CFIA") return `NET WT / POIDS NET ${qtyVal} ${qtyUnit}`;
      if (targetCountry === "JP_CAA") return `\u5185\u5BB9\u91CF: ${qtyVal}${qtyUnit}`;
      if (targetCountry === "BR_ANVISA") return `PESO L\xCDQUIDO ${qtyVal} ${qtyUnit}`;
      if (targetCountry === "CN_SAMR") return `\u51C0\u542B\u91CF: ${qtyVal}${isLiquid ? "\u6BEB\u5347" : "\u514B"} (${qtyVal} ${qtyUnit})`;
      if (targetCountry === "IN_FSSAI") return `NET QTY: ${qtyVal} ${qtyUnit}`;
      return `Net Weight ${qtyVal} ${qtyUnit}`;
    }
    case "allergen_statement": {
      const list = translateAllergens(doc.declaredAllergens, targetCountry);
      return `${preset.allergenPrefix} ${list}`;
    }
    case "manufacturer_info":
      return preset.manufacturerText;
    case "mrp_batch":
      return preset.mrpBatchText || null;
    case "fssai_license":
      return preset.fssaiText || null;
    case "sc_license":
      return preset.scText || null;
    case "origin_statement":
      return preset.originText || null;
    case "ingredients": {
      const existing = doc.nodes.find((n) => n.type === "text" && n.role === "ingredients");
      if (!existing) return `${preset.ingredientsPrefix} Oats, Water, Sunflower Oil, Sea Salt.`;
      const body = existing.text.replace(/^(Ingredients\s*\/?\s*Ingrédients?:|Ingredients:|Zutaten:|原材料名:|配料表:)/i, "").trim();
      return `${preset.ingredientsPrefix} ${body}`;
    }
    default:
      return null;
  }
}
function localizeDocumentForCountry(doc, targetCountry) {
  const rule = COUNTRY_RULES[targetCountry];
  const updatedNodes = doc.nodes.map((node) => {
    if (node.type !== "text") return node;
    const translated = translateNodeRoleText(node.role, doc, targetCountry);
    if (!translated) return node;
    return {
      ...node,
      text: translated,
      fontWeight: node.role === "allergen_statement" && rule.requireBoldAllergens ? "700" : node.fontWeight
    };
  });
  return {
    ...doc,
    country: targetCountry,
    nodes: updatedNodes,
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
}
export {
  COUNTRY_LOCALIZATION_PRESETS,
  localizeDocumentForCountry,
  translateAllergens,
  translateNodeRoleText
};
