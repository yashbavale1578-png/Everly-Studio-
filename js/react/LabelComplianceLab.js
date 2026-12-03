import { COUNTRY_LIST } from "../engine/regulations/countries.js";
import { computeLabelSimulation } from "./simulationEngine.js";

/**
 * Everly Studio — Interactive Packaging Compliance Lab (React 18)
 *
 * Uses genuine React 18 functional components & hooks (useState, useMemo, useEffect).
 * Mirrors the idiomatic JSX source in `src/react/LabelComplianceLab.jsx` so the site
 * executes real React 18 in the browser with zero bundler and strict CSP compliance.
 */
export function createLabelComplianceLabComponent(React) {
  const { createElement: h, useState, useMemo, useEffect } = React;

  function MetricPill({ label, value, sub }) {
    return h(
      "div",
      { className: "react-metric-pill" },
      h("div", { className: "font-mono muted-text react-metric-label" }, label),
      h("div", { className: "font-mono react-metric-value" }, value),
      sub ? h("div", { className: "muted-text react-metric-sub" }, sub) : null
    );
  }

  function LiveLabelMockup({ sim, productName, isVegetarian, isBeverage, hasAllergens, hasNetQty, hasNutrition, hasBarcode }) {
    const aspect = Math.max(0.58, Math.min(1.35, sim.widthMm / sim.heightMm));
    const cardW = Math.round(170 * Math.sqrt(aspect));
    const cardH = Math.round(170 / Math.sqrt(aspect));

    return h(
      "div",
      { className: "react-mockup-stage" },
      h(
        "div",
        {
          className: "react-mockup-pouch",
          style: { width: `${cardW}px`, minHeight: `${cardH}px` }
        },
        h("div", { className: "react-mockup-bleed", title: "4mm Safe Zone" }),
        h(
          "div",
          { className: "react-mockup-toprow" },
          h("span", { className: "font-mono react-mockup-cc" }, `${sim.flagCode} · ${sim.authority.split(" ")[0]}`),
          sim.country === "IN_FSSAI"
            ? h("span", {
                className: `react-veg-dot ${isVegetarian ? "veg" : "nonveg"}`,
                title: isVegetarian ? "FSSAI Vegetarian Symbol" : "FSSAI Non-Vegetarian Symbol"
              })
            : null
        ),
        h("div", { className: "react-mockup-title" }, productName.trim() || "Untitled Product"),
        h(
          "div",
          { className: "react-mockup-badges" },
          sim.badges.map((b) =>
            h("span", { key: b.code, className: `react-mini-badge tone-${b.tone} font-mono` }, b.code)
          )
        ),
        hasAllergens
          ? h("div", { className: "react-mockup-allergen" }, "ALLERGEN: CONTAINS MILK, SOY")
          : null,
        hasNutrition
          ? h(
              "div",
              { className: "react-mockup-nut font-mono" },
              h("span", null, "NUTRITION"),
              h("span", null, isBeverage ? "120 kcal / 250ml" : "150 kcal / 30g")
            )
          : null,
        h(
          "div",
          { className: "react-mockup-footer" },
          hasNetQty
            ? h("span", { className: "font-mono react-mockup-net" }, isBeverage ? "NET 250 ml" : "NET WT 150 g")
            : h("span", { className: "font-mono react-mockup-miss" }, "MISSING NET WT"),
          hasBarcode ? h("span", { className: "font-mono react-mockup-bar" }, "▮▯▮▮▯▮") : null
        )
      ),
      h(
        "div",
        { className: "font-mono muted-text react-mockup-dim" },
        `${sim.widthMm} × ${sim.heightMm} mm · ${sim.pxW}×${sim.pxH}px @ ${sim.dpi} DPI`
      )
    );
  }

  function ChecklistItem({ item }) {
    return h(
      "li",
      { className: `react-check-item ${item.passed ? "pass" : "fail"}` },
      h("span", { className: "react-check-icon" }, item.passed ? "✓" : "!"),
      h(
        "div",
        { style: { minWidth: 0 } },
        h("div", { className: "react-check-title" }, item.label),
        h("div", { className: "muted-text react-check-detail" }, item.detail)
      )
    );
  }

  return function LabelComplianceLab({ initialCountry = "IN_FSSAI", onCreateFromLab }) {
    const [country, setCountry] = useState(initialCountry);
    const [productName, setProductName] = useState("Aarav Masala Chips");
    const [widthMm, setWidthMm] = useState(140);
    const [heightMm, setHeightMm] = useState(190);
    const [dpi, setDpi] = useState(300);
    const [isVegetarian, setIsVegetarian] = useState(true);
    const [isBeverage, setIsBeverage] = useState(false);
    const [hasAllergens, setHasAllergens] = useState(true);
    const [hasNetQty, setHasNetQty] = useState(true);
    const [hasNutrition, setHasNutrition] = useState(true);
    const [hasBarcode, setHasBarcode] = useState(true);
    const [interactions, setInteractions] = useState(0);

    useEffect(() => {
      setInteractions((n) => n + 1);
    }, [country, widthMm, heightMm, dpi, isVegetarian, isBeverage, hasAllergens, hasNetQty, hasNutrition, hasBarcode]);

    const sim = useMemo(
      () =>
        computeLabelSimulation({
          country,
          productName,
          widthMm,
          heightMm,
          dpi,
          isVegetarian,
          isBeverage,
          hasAllergens,
          hasNetQty,
          hasNutrition,
          hasBarcode
        }),
      [country, productName, widthMm, heightMm, dpi, isVegetarian, isBeverage, hasAllergens, hasNetQty, hasNutrition, hasBarcode]
    );

    const handleLaunch = () => {
      if (typeof onCreateFromLab === "function") {
        onCreateFromLab({
          title: productName.trim() || "New Packaging Label",
          country,
          widthMm,
          heightMm,
          dpi,
          isVegetarian,
          isBeverage
        });
      }
    };

    const toggleItems = [
      { id: "veg", label: isVegetarian ? "Vegetarian" : "Non-Veg", value: isVegetarian, toggle: () => setIsVegetarian((v) => !v) },
      { id: "bev", label: "Beverage SKU", value: isBeverage, toggle: () => setIsBeverage((v) => !v) },
      { id: "all", label: "Allergens", value: hasAllergens, toggle: () => setHasAllergens((v) => !v) },
      { id: "net", label: "Net Quantity", value: hasNetQty, toggle: () => setHasNetQty((v) => !v) },
      { id: "nut", label: "Nutrition Box", value: hasNutrition, toggle: () => setHasNutrition((v) => !v) },
      { id: "bar", label: "EAN Barcode", value: hasBarcode, toggle: () => setHasBarcode((v) => !v) }
    ];

    return h(
      "section",
      { className: "react-lab-card", "data-react-island": "LabelComplianceLab" },
      h(
        "div",
        { className: "react-lab-header" },
        h(
          "div",
          null,
          h(
            "div",
            { className: "react-eyebrow-row" },
            h("span", { className: "react-badge font-mono" }, `⚛ React ${React.version || "18"} Live Island`),
            h("span", { className: "font-mono muted-text", style: { fontSize: "0.7rem" } }, `Hooks Active · ${interactions} state updates`)
          ),
          h("h2", { className: "react-lab-title" }, "Interactive Packaging & Compliance Simulator"),
          h(
            "p",
            { className: "muted-text", style: { margin: "4px 0 0", fontSize: "0.86rem" } },
            "Test dimensions, DPI, and statutory declarations live in React 18 — then launch directly into the millimeter studio."
          )
        ),
        h(
          "div",
          { className: "react-score-chip" },
          h("span", { className: sim.score === 100 ? "dot-pass" : "dot-fail" }),
          h("span", { className: "font-mono", style: { fontWeight: 800, fontSize: "0.95rem" } }, `${sim.score}/100`),
          h("span", { className: "muted-text", style: { fontSize: "0.74rem" } }, sim.score === 100 ? "Ready" : "Action Needed")
        )
      ),
      h(
        "div",
        { className: "react-lab-grid" },
        // Left column: React controlled inputs
        h(
          "div",
          { className: "react-lab-controls" },
          h(
            "div",
            { className: "input-box" },
            h("label", { htmlFor: "react-lab-product" }, "Product Name"),
            h("input", {
              id: "react-lab-product",
              type: "text",
              value: productName,
              maxLength: 48,
              onChange: (e) => setProductName(e.target.value),
              placeholder: "e.g., Aarav Masala Chips"
            })
          ),
          h(
            "div",
            { className: "input-box" },
            h("label", { htmlFor: "react-lab-country" }, "Target Jurisdiction (10 Built-In)"),
            h(
              "select",
              {
                id: "react-lab-country",
                value: country,
                onChange: (e) => setCountry(e.target.value)
              },
              COUNTRY_LIST.map((c) =>
                h("option", { key: c.code, value: c.code }, `${c.flagCode} · ${c.name} (${c.authority})`)
              )
            )
          ),
          h(
            "div",
            { className: "react-sliders-row" },
            h(
              "div",
              { className: "react-slider-field" },
              h(
                "div",
                { className: "react-slider-top" },
                h("label", { htmlFor: "react-lab-w" }, "Width"),
                h("span", { className: "font-mono" }, `${widthMm} mm`)
              ),
              h("input", {
                id: "react-lab-w",
                type: "range",
                min: 60,
                max: 260,
                step: 5,
                value: widthMm,
                onChange: (e) => setWidthMm(Number(e.target.value))
              })
            ),
            h(
              "div",
              { className: "react-slider-field" },
              h(
                "div",
                { className: "react-slider-top" },
                h("label", { htmlFor: "react-lab-h" }, "Height"),
                h("span", { className: "font-mono" }, `${heightMm} mm`)
              ),
              h("input", {
                id: "react-lab-h",
                type: "range",
                min: 80,
                max: 300,
                step: 5,
                value: heightMm,
                onChange: (e) => setHeightMm(Number(e.target.value))
              })
            )
          ),
          h(
            "div",
            { className: "react-dpi-row" },
            h("span", { className: "font-mono muted-text", style: { fontSize: "0.7rem" } }, "EXPORT RESOLUTION"),
            h(
              "div",
              { style: { display: "flex", gap: "6px" } },
              [150, 300, 600].map((val) =>
                h(
                  "button",
                  {
                    key: val,
                    type: "button",
                    className: `react-toggle-chip font-mono ${dpi === val ? "active" : ""}`,
                    onClick: () => setDpi(val)
                  },
                  `${val} DPI`
                )
              )
            )
          ),
          h(
            "div",
            { className: "react-toggles-wrap" },
            toggleItems.map((t) =>
              h(
                "button",
                {
                  key: t.id,
                  type: "button",
                  className: `react-toggle-chip ${t.value ? "active" : ""}`,
                  onClick: t.toggle,
                  "aria-pressed": t.value ? "true" : "false"
                },
                `${t.value ? "✓ " : "+ "}${t.label}`
              )
            )
          ),
          h(
            "div",
            { className: "react-metrics-row" },
            h(MetricPill, { label: "PDP AREA", value: `${sim.areaCm2} cm²`, sub: sim.countryName }),
            h(MetricPill, { label: "MIN NET QTY", value: `${sim.minNetMm} mm`, sub: `${sim.minNetPt} pt floor` }),
            h(MetricPill, { label: "PRESS PIXELS", value: `${sim.pxW}×${sim.pxH}`, sub: `at ${sim.dpi} DPI` })
          )
        ),
        // Middle column: Live React Packaging Preview
        h(LiveLabelMockup, {
          sim,
          productName,
          isVegetarian,
          isBeverage,
          hasAllergens,
          hasNetQty,
          hasNutrition,
          hasBarcode
        }),
        // Right column: Live Statutory Checklist + Studio Bridge CTA
        h(
          "div",
          { className: "react-lab-checklist" },
          h(
            "div",
            { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" } },
            h("span", { className: "font-mono muted-text", style: { fontSize: "0.7rem", textTransform: "uppercase" } }, `${sim.authority} CHECKLIST`),
            h("span", { className: "font-mono", style: { fontSize: "0.74rem", fontWeight: 700 } }, `${sim.passedCount}/${sim.totalChecks} Passed`)
          ),
          h(
            "ul",
            { className: "react-check-list" },
            sim.checks.map((item) => h(ChecklistItem, { key: item.id, item }))
          ),
          h(
            "button",
            {
              type: "button",
              className: "btn btn-primary",
              id: "btn-react-launch-studio",
              style: { width: "100%", marginTop: "auto" },
              onClick: handleLaunch
            },
            "Create This Package in Studio →"
          )
        )
      )
    );
  };
}
