const BADGE_CATALOG = {
  IN_VEG: {
    kind: "IN_VEG",
    label: "FSSAI Veg Symbol",
    countryHint: "India (PDP)",
    defaultWidthMm: 10,
    defaultHeightMm: 10
  },
  IN_NON_VEG: {
    kind: "IN_NON_VEG",
    label: "FSSAI Non-Veg Symbol",
    countryHint: "India (PDP)",
    defaultWidthMm: 10,
    defaultHeightMm: 10
  },
  IN_FSSAI_LOGO: {
    kind: "IN_FSSAI_LOGO",
    label: "FSSAI License Mark",
    countryHint: "India (14-Digit Lic)",
    defaultWidthMm: 24,
    defaultHeightMm: 11
  },
  BR_LUPA_SUGAR: {
    kind: "BR_LUPA_SUGAR",
    label: "ANVISA Lupa (A\xE7\xFAcar)",
    countryHint: "Brazil (Top Half PDP)",
    defaultWidthMm: 36,
    defaultHeightMm: 13
  },
  BR_LUPA_SAT_FAT: {
    kind: "BR_LUPA_SAT_FAT",
    label: "ANVISA Lupa (Gordura Sat.)",
    countryHint: "Brazil (Top Half PDP)",
    defaultWidthMm: 38,
    defaultHeightMm: 13
  },
  BR_LUPA_SODIUM: {
    kind: "BR_LUPA_SODIUM",
    label: "ANVISA Lupa (S\xF3dio)",
    countryHint: "Brazil (Top Half PDP)",
    defaultWidthMm: 34,
    defaultHeightMm: 13
  },
  CA_FOP_HIGH_IN: {
    kind: "CA_FOP_HIGH_IN",
    label: "CFIA FOP High In / \xC9lev\xE9 en",
    countryHint: "Canada (PDP Top)",
    defaultWidthMm: 44,
    defaultHeightMm: 18
  },
  SG_NUTRI_GRADE_A: {
    kind: "SG_NUTRI_GRADE_A",
    label: "Nutri-Grade A",
    countryHint: "Singapore (Beverage PDP)",
    defaultWidthMm: 28,
    defaultHeightMm: 14
  },
  SG_NUTRI_GRADE_B: {
    kind: "SG_NUTRI_GRADE_B",
    label: "Nutri-Grade B",
    countryHint: "Singapore (Beverage PDP)",
    defaultWidthMm: 28,
    defaultHeightMm: 14
  },
  SG_NUTRI_GRADE_C: {
    kind: "SG_NUTRI_GRADE_C",
    label: "Nutri-Grade C",
    countryHint: "Singapore (Beverage PDP)",
    defaultWidthMm: 28,
    defaultHeightMm: 14
  },
  SG_NUTRI_GRADE_D: {
    kind: "SG_NUTRI_GRADE_D",
    label: "Nutri-Grade D",
    countryHint: "Singapore (Beverage PDP)",
    defaultWidthMm: 28,
    defaultHeightMm: 14
  },
  UK_TRAFFIC_LIGHT: {
    kind: "UK_TRAFFIC_LIGHT",
    label: "UK FOP Traffic Light",
    countryHint: "United Kingdom (PDP)",
    defaultWidthMm: 54,
    defaultHeightMm: 16
  },
  EU_NUTRI_SCORE_B: {
    kind: "EU_NUTRI_SCORE_B",
    label: "EU Nutri-Score B",
    countryHint: "EU / Germany (Optional)",
    defaultWidthMm: 34,
    defaultHeightMm: 16
  },
  AU_ORIGIN_BAR: {
    kind: "AU_ORIGIN_BAR",
    label: "AU Country of Origin Bar",
    countryHint: "Australia / NZ",
    defaultWidthMm: 38,
    defaultHeightMm: 15
  }
};
function escXml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
function getBadgeSvgDataUrl(kind, opts) {
  const lic = escXml(String(opts?.licenseNumber || "10021022000148").slice(0, 32));
  const originCountry = escXml(String(opts?.originCountry || "Australia").slice(0, 48));
  const originPct = Math.max(0, Math.min(100, Number(opts?.originPercent ?? 95) || 0));
  let svg = "";
  switch (kind) {
    case "IN_VEG":
      svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
        <rect x="4" y="4" width="92" height="92" rx="6" fill="#FFFFFF" stroke="#15803D" stroke-width="8"/>
        <circle cx="50" cy="50" r="24" fill="#15803D"/>
      </svg>`;
      break;
    case "IN_NON_VEG":
      svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
        <rect x="4" y="4" width="92" height="92" rx="6" fill="#FFFFFF" stroke="#7F1D1D" stroke-width="8"/>
        <polygon points="50,22 78,76 22,76" fill="#7F1D1D"/>
      </svg>`;
      break;
    case "IN_FSSAI_LOGO":
      svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 110">
        <rect x="2" y="2" width="236" height="106" rx="8" fill="#FFFFFF" stroke="#1E293B" stroke-width="3"/>
        <text x="120" y="52" text-anchor="middle" font-family="Arial, sans-serif" font-weight="800" font-style="italic" font-size="42" fill="#0F172A">fssai</text>
        <path d="M44 60 Q120 72 196 60" stroke="#EA580C" stroke-width="4" fill="none"/>
        <text x="120" y="90" text-anchor="middle" font-family="monospace" font-weight="700" font-size="14.5" fill="#0F172A">Lic. No. ${lic}</text>
      </svg>`;
      break;
    case "BR_LUPA_SUGAR":
    case "BR_LUPA_SAT_FAT":
    case "BR_LUPA_SODIUM": {
      const line1 = kind === "BR_LUPA_SUGAR" ? "A\xC7\xDACAR" : kind === "BR_LUPA_SAT_FAT" ? "GORDURA" : "S\xD3DIO";
      const line2 = kind === "BR_LUPA_SUGAR" ? "ADICIONADO" : kind === "BR_LUPA_SAT_FAT" ? "SATURADA" : "";
      svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 120">
        <rect x="3" y="3" width="354" height="114" rx="14" fill="#FFFFFF" stroke="#0F172A" stroke-width="5"/>
        <rect x="10" y="10" width="142" height="100" rx="10" fill="#0F172A"/>
        <circle cx="52" cy="48" r="22" fill="none" stroke="#FFFFFF" stroke-width="6"/>
        <line x1="68" y1="64" x2="88" y2="84" stroke="#FFFFFF" stroke-width="8" stroke-linecap="round"/>
        <text x="102" y="48" font-family="Arial, sans-serif" font-weight="800" font-size="22" fill="#FFFFFF">ALTO</text>
        <text x="102" y="74" font-family="Arial, sans-serif" font-weight="800" font-size="22" fill="#FFFFFF">EM</text>
        ${line2 ? `<text x="256" y="54" text-anchor="middle" font-family="Arial, sans-serif" font-weight="800" font-size="18" fill="#0F172A">${line1}</text>
               <text x="256" y="79" text-anchor="middle" font-family="Arial, sans-serif" font-weight="800" font-size="18" fill="#0F172A">${line2}</text>` : `<text x="256" y="67" text-anchor="middle" font-family="Arial, sans-serif" font-weight="800" font-size="22" fill="#0F172A">${line1}</text>`}
      </svg>`;
      break;
    }
    case "CA_FOP_HIGH_IN":
      svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 170">
        <rect x="3" y="3" width="414" height="164" rx="8" fill="#FFFFFF" stroke="#0F172A" stroke-width="5"/>
        <rect x="8" y="8" width="114" height="154" rx="4" fill="#0F172A"/>
        <circle cx="65" cy="64" r="26" fill="none" stroke="#FFFFFF" stroke-width="7"/>
        <line x1="84" y1="84" x2="104" y2="104" stroke="#FFFFFF" stroke-width="9" stroke-linecap="round"/>
        <text x="65" y="138" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="14" fill="#FFFFFF">High in / \xC9lev\xE9 en</text>
        <text x="270" y="48" text-anchor="middle" font-family="Arial, sans-serif" font-weight="800" font-size="20" fill="#0F172A">Sat. fat / Gras sat.</text>
        <line x1="138" y1="65" x2="402" y2="65" stroke="#CBD5E1" stroke-width="2"/>
        <text x="270" y="98" text-anchor="middle" font-family="Arial, sans-serif" font-weight="800" font-size="20" fill="#0F172A">Sugars / Sucres</text>
        <line x1="138" y1="115" x2="402" y2="115" stroke="#CBD5E1" stroke-width="2"/>
        <text x="270" y="146" text-anchor="middle" font-family="Arial, sans-serif" font-weight="800" font-size="20" fill="#0F172A">Sodium / Sodium</text>
      </svg>`;
      break;
    case "SG_NUTRI_GRADE_A":
    case "SG_NUTRI_GRADE_B":
    case "SG_NUTRI_GRADE_C":
    case "SG_NUTRI_GRADE_D": {
      const grade = kind.slice(-1);
      const colors = {
        A: "#15803D",
        B: "#65A30D",
        C: "#D97706",
        D: "#DC2626"
      };
      svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 140">
        <rect x="2" y="2" width="276" height="136" rx="10" fill="#FFFFFF" stroke="#0F172A" stroke-width="4"/>
        <rect x="10" y="10" width="260" height="32" rx="4" fill="#0F172A"/>
        <text x="140" y="32" text-anchor="middle" font-family="Arial, sans-serif" font-weight="800" font-size="18" fill="#FFFFFF">NUTRI-GRADE</text>
        ${["A", "B", "C", "D"].map((g, idx) => {
        const x = 16 + idx * 63;
        const active = g === grade;
        return `<rect x="${x}" y="52" width="56" height="72" rx="6" fill="${colors[g]}" opacity="${active ? 1 : 0.28}" stroke="${active ? "#0F172A" : "none"}" stroke-width="4"/>
              <text x="${x + 28}" y="102" text-anchor="middle" font-family="Arial, sans-serif" font-weight="900" font-size="38" fill="#FFFFFF">${g}</text>`;
      }).join("")}
      </svg>`;
      break;
    }
    case "UK_TRAFFIC_LIGHT":
      svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 540 160">
        <rect x="2" y="2" width="536" height="156" rx="10" fill="#FFFFFF" stroke="#334155" stroke-width="3"/>
        <text x="270" y="28" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="16" fill="#0F172A">Each serving contains</text>
        ${[
        { label: "Energy", val: "620kJ", sub: "148kcal", color: "#E2E8F0", txt: "#0F172A" },
        { label: "Fat", val: "4.2g", sub: "LOW", color: "#22C55E", txt: "#FFFFFF" },
        { label: "Saturates", val: "0.8g", sub: "LOW", color: "#22C55E", txt: "#FFFFFF" },
        { label: "Sugars", val: "6.4g", sub: "MED", color: "#F59E0B", txt: "#FFFFFF" },
        { label: "Salt", val: "0.28g", sub: "LOW", color: "#22C55E", txt: "#FFFFFF" }
      ].map((item, idx) => {
        const x = 14 + idx * 104;
        return `<rect x="${x}" y="40" width="96" height="106" rx="8" fill="${item.color}" stroke="#94A3B8" stroke-width="1.5"/>
              <text x="${x + 48}" y="66" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="14" fill="${item.txt}">${item.label}</text>
              <text x="${x + 48}" y="100" text-anchor="middle" font-family="Arial, sans-serif" font-weight="800" font-size="18" fill="${item.txt}">${item.val}</text>
              <text x="${x + 48}" y="128" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="12" fill="${item.txt}">${item.sub}</text>`;
      }).join("")}
      </svg>`;
      break;
    case "EU_NUTRI_SCORE_B":
      svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 160">
        <rect x="2" y="2" width="336" height="156" rx="10" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="3"/>
        <text x="170" y="34" text-anchor="middle" font-family="Arial, sans-serif" font-weight="800" font-size="20" fill="#334155">NUTRI-SCORE</text>
        ${[
        { g: "A", c: "#038141", active: false },
        { g: "B", c: "#85BB2F", active: true },
        { g: "C", c: "#FECB02", active: false },
        { g: "D", c: "#EE8100", active: false },
        { g: "E", c: "#E63E11", active: false }
      ].map((item, idx) => {
        const x = 18 + idx * 62;
        const y = item.active ? 46 : 56;
        const h = item.active ? 98 : 78;
        return `<rect x="${x}" y="${y}" width="56" height="${h}" rx="8" fill="${item.c}" opacity="${item.active ? 1 : 0.65}" stroke="${item.active ? "#FFFFFF" : "none"}" stroke-width="4"/>
              <text x="${x + 28}" y="${y + h * 0.66}" text-anchor="middle" font-family="Arial, sans-serif" font-weight="900" font-size="${item.active ? 44 : 32}" fill="#FFFFFF">${item.g}</text>`;
      }).join("")}
      </svg>`;
      break;
    case "AU_ORIGIN_BAR":
      svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 380 150">
        <rect x="2" y="2" width="376" height="146" rx="8" fill="#FFFFFF" stroke="#0F172A" stroke-width="4"/>
        <polygon points="48,26 58,46 80,46 62,59 69,80 48,67 27,80 34,59 16,46 38,46" fill="#15803D"/>
        <text x="100" y="54" font-family="Arial, sans-serif" font-weight="800" font-size="22" fill="#0F172A">Made in ${originCountry}</text>
        <text x="100" y="80" font-family="Arial, sans-serif" font-weight="600" font-size="16" fill="#334155">from at least ${originPct}% local ingredients</text>
        <rect x="24" y="102" width="332" height="22" rx="4" fill="#E2E8F0" stroke="#0F172A" stroke-width="2"/>
        <rect x="24" y="102" width="${Math.round(332 * originPct / 100)}" height="22" rx="4" fill="#15803D"/>
      </svg>`;
      break;
  }
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
export {
  BADGE_CATALOG,
  getBadgeSvgDataUrl
};
