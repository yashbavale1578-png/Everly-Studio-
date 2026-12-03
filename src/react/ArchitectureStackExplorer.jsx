import React, { useState } from "react";

const LAYERS = [
  {
    id: "react",
    tag: "REACT 18 ISLANDS",
    title: "React 18 Interactive UI Islands",
    summary:
      "Dedicated React 18 functional components using useState, useMemo, and useEffect power interactive compliance simulations and live architectural inspection without heavy bundler overhead.",
    files: [
      "src/react/LabelComplianceLab.jsx",
      "src/react/ArchitectureStackExplorer.jsx",
      "js/react/mountReactIslands.js"
    ],
    metrics: [
      ["Runtime", "React 18.3.1 (createRoot)"],
      ["CSP Policy", "Zero unsafe-eval"],
      ["Bridge", "Direct state sync to Studio"]
    ]
  },
  {
    id: "canvas",
    tag: "KONVA.JS 2D CANVAS",
    title: "Calibrated Millimeter Packaging Canvas",
    summary:
      "A physical millimeter canvas with 3mm bleed, 4mm safe zone, direct inline on-canvas text editing, curved text, 7 text effects, photo frames, freehand auto-shape, and custom DPI up to 600.",
    files: ["js/components/editor.js", "js/engine/canva-tools.js", "js/engine/units.js"],
    metrics: [
      ["Units", "mm · cm · in · px"],
      ["Zoom Range", "25% – 400% cursor-anchored"],
      ["History", "50-step Undo / Redo"]
    ]
  },
  {
    id: "rules",
    tag: "10-COUNTRY RULE ENGINE",
    title: "Deterministic Statutory Compliance Engine",
    summary:
      "Instant offline-capable validation across India FSSAI, US FDA, EU LMIV, UK FSA, Canada CFIA, Australia FSANZ, Japan CAA, Brazil ANVISA, Singapore SFA, and China SAMR.",
    files: [
      "js/engine/regulations/countries.js",
      "js/engine/regulations/validator.js",
      "js/engine/regulations/symbols.js"
    ],
    metrics: [
      ["Markets", "10 Built-in Rulebooks"],
      ["Auto-Fix", "1-Click Statutory Repair"],
      ["Tests", "Automated Node Test Suite"]
    ]
  },
  {
    id: "security",
    tag: "FIREBASE & SECURITY",
    title: "Google OAuth 2.0, Firestore & Hardening",
    summary:
      "Real Firebase Authentication, server-enforced Firestore plan tiers (users/{uid}), signed local session envelopes, strict Vercel CSP headers, and full GDPR/DPDP data portability controls.",
    files: ["js/firebase.js", "js/engine/security.js", "vercel.json"],
    metrics: [
      ["Identity", "Firebase Google OAuth 2.0"],
      ["Headers", "HSTS · CSP · X-Frame-Options"],
      ["Privacy", "Export & Instant Erase"]
    ]
  }
];

/**
 * Interactive Hybrid Architecture Explorer (React 18 JSX Source).
 * Zero-build runtime counterpart lives at `js/react/ArchitectureStackExplorer.js`.
 */
export default function ArchitectureStackExplorer() {
  const [activeId, setActiveId] = useState("react");
  const [clicks, setClicks] = useState(0);
  const active = LAYERS.find((l) => l.id === activeId) || LAYERS[0];

  return (
    <section className="react-arch-card" data-react-island="ArchitectureStackExplorer">
      <div className="react-lab-header">
        <div>
          <div className="react-eyebrow-row">
            <span className="react-badge font-mono">⚛ React {React.version || "18"} Component</span>
            <span className="font-mono muted-text" style={{ fontSize: "0.7rem" }}>
              Interactive Layer Explorer · {clicks} inspections
            </span>
          </div>
          <h2 className="react-lab-title">Inspect Everly Studio&apos;s Hybrid Stack</h2>
        </div>
      </div>

      <div className="react-arch-tabs" role="tablist">
        {LAYERS.map((layer) => (
          <button
            key={layer.id}
            type="button"
            role="tab"
            aria-selected={layer.id === activeId ? "true" : "false"}
            className={`react-arch-tab ${layer.id === activeId ? "active" : ""}`}
            onClick={() => {
              setActiveId(layer.id);
              setClicks((c) => c + 1);
            }}
          >
            {layer.tag}
          </button>
        ))}
      </div>

      <div className="react-arch-panel">
        <div>
          <h3 style={{ margin: "0 0 8px", fontSize: "1.2rem" }}>{active.title}</h3>
          <p className="muted-text" style={{ margin: "0 0 14px", fontSize: "0.88rem", lineHeight: 1.6 }}>
            {active.summary}
          </p>
          <div className="react-arch-files">
            {active.files.map((f) => (
              <code key={f} className="react-file-pill font-mono">
                {f}
              </code>
            ))}
          </div>
        </div>

        <div className="react-arch-metrics">
          {active.metrics.map(([k, v]) => (
            <div key={k} className="react-metric-pill">
              <div className="font-mono muted-text react-metric-label">{k}</div>
              <div className="font-mono react-metric-value" style={{ fontSize: "0.88rem" }}>
                {v}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
