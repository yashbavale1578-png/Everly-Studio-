import React, { useEffect, useMemo, useState } from "react";
import { COUNTRY_LIST } from "../../js/engine/regulations/countries.js";
import { computeLabelSimulation } from "../../js/react/simulationEngine.js";

function MetricPill({ label, value, sub }) {
  return (
    <div className="react-metric-pill">
      <div className="font-mono muted-text react-metric-label">{label}</div>
      <div className="font-mono react-metric-value">{value}</div>
      {sub && <div className="muted-text react-metric-sub">{sub}</div>}
    </div>
  );
}

function LiveLabelMockup({
  sim,
  productName,
  isVegetarian,
  isBeverage,
  hasAllergens,
  hasNetQty,
  hasNutrition,
  hasBarcode
}) {
  const aspect = Math.max(0.58, Math.min(1.35, sim.widthMm / sim.heightMm));
  const cardW = Math.round(170 * Math.sqrt(aspect));
  const cardH = Math.round(170 / Math.sqrt(aspect));

  return (
    <div className="react-mockup-stage">
      <div className="react-mockup-pouch" style={{ width: `${cardW}px`, minHeight: `${cardH}px` }}>
        <div className="react-mockup-bleed" title="4mm Safe Zone" />
        <div className="react-mockup-toprow">
          <span className="font-mono react-mockup-cc">
            {sim.flagCode} · {sim.authority.split(" ")[0]}
          </span>
          {sim.country === "IN_FSSAI" && (
            <span
              className={`react-veg-dot ${isVegetarian ? "veg" : "nonveg"}`}
              title={isVegetarian ? "FSSAI Vegetarian Symbol" : "FSSAI Non-Vegetarian Symbol"}
            />
          )}
        </div>
        <div className="react-mockup-title">{productName.trim() || "Untitled Product"}</div>
        <div className="react-mockup-badges">
          {sim.badges.map((b) => (
            <span key={b.code} className={`react-mini-badge tone-${b.tone} font-mono`}>
              {b.code}
            </span>
          ))}
        </div>
        {hasAllergens && <div className="react-mockup-allergen">ALLERGEN: CONTAINS MILK, SOY</div>}
        {hasNutrition && (
          <div className="react-mockup-nut font-mono">
            <span>NUTRITION</span>
            <span>{isBeverage ? "120 kcal / 250ml" : "150 kcal / 30g"}</span>
          </div>
        )}
        <div className="react-mockup-footer">
          {hasNetQty ? (
            <span className="font-mono react-mockup-net">{isBeverage ? "NET 250 ml" : "NET WT 150 g"}</span>
          ) : (
            <span className="font-mono react-mockup-miss">MISSING NET WT</span>
          )}
          {hasBarcode && <span className="font-mono react-mockup-bar">▮▯▮▮▯▮</span>}
        </div>
      </div>
      <div className="font-mono muted-text react-mockup-dim">
        {sim.widthMm} × {sim.heightMm} mm · {sim.pxW}×{sim.pxH}px @ {sim.dpi} DPI
      </div>
    </div>
  );
}

function ChecklistItem({ item }) {
  return (
    <li className={`react-check-item ${item.passed ? "pass" : "fail"}`}>
      <span className="react-check-icon">{item.passed ? "✓" : "!"}</span>
      <div style={{ minWidth: 0 }}>
        <div className="react-check-title">{item.label}</div>
        <div className="muted-text react-check-detail">{item.detail}</div>
      </div>
    </li>
  );
}

/**
 * Interactive React 18 Packaging & Regulatory Compliance Simulator (JSX Source).
 * Zero-build runtime counterpart lives at `js/react/LabelComplianceLab.js`.
 */
export default function LabelComplianceLab({ initialCountry = "IN_FSSAI", onCreateFromLab }) {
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

  return (
    <section className="react-lab-card" data-react-island="LabelComplianceLab">
      <div className="react-lab-header">
        <div>
          <div className="react-eyebrow-row">
            <span className="react-badge font-mono">⚛ React {React.version || "18"} Live Island</span>
            <span className="font-mono muted-text" style={{ fontSize: "0.7rem" }}>
              Hooks Active · {interactions} state updates
            </span>
          </div>
          <h2 className="react-lab-title">Interactive Packaging &amp; Compliance Simulator</h2>
          <p className="muted-text" style={{ margin: "4px 0 0", fontSize: "0.86rem" }}>
            Test dimensions, DPI, and statutory declarations live in React 18 — then launch directly into the millimeter studio.
          </p>
        </div>
        <div className="react-score-chip">
          <span className={sim.score === 100 ? "dot-pass" : "dot-fail"} />
          <span className="font-mono" style={{ fontWeight: 800, fontSize: "0.95rem" }}>
            {sim.score}/100
          </span>
          <span className="muted-text" style={{ fontSize: "0.74rem" }}>
            {sim.score === 100 ? "Ready" : "Action Needed"}
          </span>
        </div>
      </div>

      <div className="react-lab-grid">
        <div className="react-lab-controls">
          <div className="input-box">
            <label htmlFor="react-lab-product">Product Name</label>
            <input
              id="react-lab-product"
              type="text"
              value={productName}
              maxLength={48}
              onChange={(e) => setProductName(e.target.value)}
              placeholder="e.g., Aarav Masala Chips"
            />
          </div>

          <div className="input-box">
            <label htmlFor="react-lab-country">Target Jurisdiction (10 Built-In)</label>
            <select id="react-lab-country" value={country} onChange={(e) => setCountry(e.target.value)}>
              {COUNTRY_LIST.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.flagCode} · {c.name} ({c.authority})
                </option>
              ))}
            </select>
          </div>

          <div className="react-sliders-row">
            <div className="react-slider-field">
              <div className="react-slider-top">
                <label htmlFor="react-lab-w">Width</label>
                <span className="font-mono">{widthMm} mm</span>
              </div>
              <input
                id="react-lab-w"
                type="range"
                min={60}
                max={260}
                step={5}
                value={widthMm}
                onChange={(e) => setWidthMm(Number(e.target.value))}
              />
            </div>

            <div className="react-slider-field">
              <div className="react-slider-top">
                <label htmlFor="react-lab-h">Height</label>
                <span className="font-mono">{heightMm} mm</span>
              </div>
              <input
                id="react-lab-h"
                type="range"
                min={80}
                max={300}
                step={5}
                value={heightMm}
                onChange={(e) => setHeightMm(Number(e.target.value))}
              />
            </div>
          </div>

          <div className="react-dpi-row">
            <span className="font-mono muted-text" style={{ fontSize: "0.7rem" }}>
              EXPORT RESOLUTION
            </span>
            <div style={{ display: "flex", gap: "6px" }}>
              {[150, 300, 600].map((val) => (
                <button
                  key={val}
                  type="button"
                  className={`react-toggle-chip font-mono ${dpi === val ? "active" : ""}`}
                  onClick={() => setDpi(val)}
                >
                  {val} DPI
                </button>
              ))}
            </div>
          </div>

          <div className="react-toggles-wrap">
            {toggleItems.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`react-toggle-chip ${t.value ? "active" : ""}`}
                onClick={t.toggle}
                aria-pressed={t.value ? "true" : "false"}
              >
                {t.value ? "✓ " : "+ "}
                {t.label}
              </button>
            ))}
          </div>

          <div className="react-metrics-row">
            <MetricPill label="PDP AREA" value={`${sim.areaCm2} cm²`} sub={sim.countryName} />
            <MetricPill label="MIN NET QTY" value={`${sim.minNetMm} mm`} sub={`${sim.minNetPt} pt floor`} />
            <MetricPill label="PRESS PIXELS" value={`${sim.pxW}×${sim.pxH}`} sub={`at ${sim.dpi} DPI`} />
          </div>
        </div>

        <LiveLabelMockup
          sim={sim}
          productName={productName}
          isVegetarian={isVegetarian}
          isBeverage={isBeverage}
          hasAllergens={hasAllergens}
          hasNetQty={hasNetQty}
          hasNutrition={hasNutrition}
          hasBarcode={hasBarcode}
        />

        <div className="react-lab-checklist">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
            <span className="font-mono muted-text" style={{ fontSize: "0.7rem", textTransform: "uppercase" }}>
              {sim.authority} CHECKLIST
            </span>
            <span className="font-mono" style={{ fontSize: "0.74rem", fontWeight: 700 }}>
              {sim.passedCount}/{sim.totalChecks} Passed
            </span>
          </div>
          <ul className="react-check-list">
            {sim.checks.map((item) => (
              <ChecklistItem key={item.id} item={item} />
            ))}
          </ul>
          <button
            type="button"
            className="btn btn-primary"
            id="btn-react-launch-studio"
            style={{ width: "100%", marginTop: "auto" }}
            onClick={handleLaunch}
          >
            Create This Package in Studio →
          </button>
        </div>
      </div>
    </section>
  );
}
