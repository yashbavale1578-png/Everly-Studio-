# Antigravity Fast-Build Prompt: Everly Studio (1-Day Production MVP)

> **Execution Mode — FAST & TOKEN-EFFICIENT**: Build this cleanly in minimal turns. **HARD RULE — ZERO COMMENTS**: Do NOT write any comments (`//`, `/* ... */`, `{/* ... */}`, or JSDoc) anywhere in any code file, and never use comments again in this session. Write concise, self-documenting TypeScript with **zero boilerplate docs** and **zero unrequested features**. Do NOT build an in-app image generator or 3D Three.js viewer. Use a single data-driven config for all 10 countries instead of 10 separate files.

## 0. Skill & Aesthetic Directive

1. Before starting, install **Apple Motion Graphics** and keep it active across the entire session alongside the already-installed workspace skills.

2. **Zero AI Slop**: Dark graphite studio chrome (`#111318` / `#181B22`), `1px solid rgba(255,255,255,0.08)` hairline borders, cool slate canvas desk (`#E2E8F0`), `Inter` UI font + `JetBrains Mono` for `mm`/`pt`/scores.

## 1. Mission

Build **Everly Studio** — a fast, bug-free, browser-based **"Canva for Government-Compliant Commodity Packaging & Labeling"**. Companies design labels in a Canva-style visual editor while a **Deterministic + AI Regulatory Engine** enforces the exact labeling laws of **10 countries** in real time.

### Scope Boundaries (Strict — Do Not Exceed)

* **NO** in-app AI image generator (`/api/ai/generate-image` is forbidden). If demo templates need product visuals, generate 2–3 lightweight static PNG/SVG assets into `public/assets/` during build.

* **NO** 3D Three.js mockup viewport. Focus 100% on a rock-solid 2D Canva-style packaging editor.

* **NO** database/auth setup — persist projects in `localStorage` + JSON import/export.

## 2. Lean Tech Stack & File Map

* **Stack**: Next.js 15 (App Router) + React 19 + TypeScript (`strict: true`) + Tailwind CSS v4 + Radix UI + Lucide React

* **2D Canvas**: `konva` + `react-konva` (loaded via `next/dynamic(..., { ssr: false })`)

* **State & Undo/Redo**: `zustand` + `immer` (simple `past/future` history stack for `Cmd/Ctrl+Z`)

* **Export & Barcodes**: `pdf-lib` (client-side 300 DPI PDF with 3mm bleed & crop marks + 1-page Compliance Certificate PDF) + `bwip-js` (real EAN-13 / QR codes)

* **Zero-API-Key Client-Side AI Engine**: Runs **100% in the browser** (`src/engine/regulations/autofix.ts` + `translator.ts`) with **no external LLM API keys or `/api/*` routes required**—instant, free, and offline-ready.

```
src/
├── app/
│   ├── layout.tsx                        # Inter + JetBrains Mono fonts
│   ├── page.tsx                          # Launcher: 3 Instant Demo Projects + Blank Die-line
│   └── editor/[projectId]/page.tsx       # Main Studio
├── components/editor/
│   ├── TopBar.tsx                        # Title, Undo/Redo, Country Pill, Compliance Score, Auto-Fix, Export
│   ├── LeftRail.tsx + SideDrawer.tsx     # Templates, Regulatory Blocks, Elements, Text, Uploads, AI Copilot
│   ├── CanvasViewport.tsx                # 3-layer Konva Stage (Bleed/Trim/SafeZone + Magnetic Snapping + Transformer)
│   ├── FloatingToolbar.tsx               # Font, pt + mm size, Color, Align, Lock, Delete
│   ├── RightInspector.tsx                # Tab 1: Live Compliance Auditor | Tab 2: Layers
│   ├── BottomBar.tsx                     # Panel switcher, Zoom slider, Bleed/SafeZone toggles
│   └── nodes/                            # TextNode, ImageNode, BadgeNode, NutritionTableNode, BarcodeNode
├── components/modals/
│   ├── ExportModal.tsx                   # Client-side 300 DPI Print PDF (bleed+crop marks), PNG, Audit Certificate PDF
│   └── NutritionModal.tsx                # Guided nutrient form -> country-formatted table
└── engine/
    ├── units.ts                          # mm <-> px (96 DPI screen / 300 DPI print), pt <-> mm, x-height & PDP cm²
    ├── store.ts                          # Zustand + Immer + Undo/Redo
    ├── demo-projects.ts                  # 3 pre-built demo packages + "Simulate Violation" button
    └── regulations/
        ├── countries.ts                  # Single typed registry for all 10 countries
        ├── symbols.ts                    # Crisp SVG/Konva paths (Veg/Non-Veg, Brazil Lupa, Canada FOP, Nutri-Grade)
        ├── validator.ts                  # Real-time deterministic validator (font mm, symbols, allergens, safe zone)
        └── autofix.ts                    # Client-side 1-click Auto-Fix, claim scanner & country unit/label translator


```

## 3. Canva-Parity Editor & Demo Features

1. **3-Layer Konva Canvas**:

   * `Layer 1`: Background & die-line fill (extends to 3mm bleed).

   * `Layer 2`: Design & regulatory nodes (Text, Image, Nutrition Table, Vector Symbols, Barcode).

   * `Layer 3` (`listening={false}`): 3mm Bleed (dashed red), Trim line (solid slate), 4mm Safe Zone (dashed cyan; elements crossing outside trigger a live violation), and 5px magnetic snap guides.

2. **Physical Unit Calibration (`units.ts`)**:

   * `1 mm = 3.7795 px` (screen) | `11.811 px` (300 DPI print) | `1 pt = 0.3528 mm`.

   * `pdpAreaCm2 = (widthMm * heightMm) / 100`.

   * FloatingToolbar displays **both `pt` and `mm`** on text selection and highlights red if below the active country's legal minimum.

3. **3 Instant Demo Projects (`demo-projects.ts`)**:

   * **Aarav Masala Chips (`IN_FSSAI`)** — includes a **"Simulate Violation"** button (drops Net Qty below `2.5 mm` & hides Veg symbol) so the user can demo live detection + **1-Click AI Auto-Fix**.

   * **SunValley Oat Milk (`US_FDA`)** — post-2020 Nutrition Facts + dual US/metric net wt + 9 allergens.

   * **Kuro Matcha Latte (`JP_CAA` / `SG_SFA`)** — switches seamlessly between Japan CAA & Singapore Nutri-Grade.

## 4. 10-Country Regulatory Engine (`src/engine/regulations/countries.ts`)

Implement all 10 countries in one clean config map + shared `validator.ts`:

 1. **`IN_FSSAI` (India — FSSAI 2020 + Legal Metrology)**: PDP Veg (green circle in square) / Non-Veg (brown triangle in square) + FSSAI Logo & 14-digit license; min letter height by PDP area (`<=200 cm²`: `1mm`, `200–500`: `2mm`, `500–2500`: `3mm`, `>2500`: `6mm`), Net Qty `>=2.5mm`; MRP, Mfg/Use-by, Customer Care; Nutrition per 100g + %RDA.

 2. **`US_FDA` (USA — 21 CFR 101 / FASTER Act)**: 6 mandatory elements (Identity, Dual US+Metric Net Qty, post-2020 Nutrition Facts w/ Added Sugars, Ingredients, **9 Allergens** incl. Sesame, Firm Name/Address); min 6pt/8pt; English.

 3. **`AU_FSANZ` (Australia/NZ — FSANZ Code)**: NIP (Energy in **kJ**, Protein, Fat, Sat Fat, Carbs, Sugars, Sodium), Country of Origin bar chart, **PEAL** bold allergens, AU/NZ supplier address, English.

 4. **`DE_EU_LMIV` (Germany / EU — Reg 1169/2011)**: Min **1.2mm x-height** (`0.9mm` if `<80 cm²`), Nutrition per 100g/100ml (**Salt**, not Sodium), **14 EU Allergens** bolded inline, German language, Nutri-Score optional.

 5. **`UK_FSA` (UK — FIR 2014 / Natasha's Law)**: Min **1.2mm x-height**, **14 Allergens** bolded inline, UK FBO address, Traffic Light FOP (Fat/Saturates/Sugars/Salt), English.

 6. **`CA_CFIA` (Canada — SFCR 2026)**: **Mandatory Bilingual (EN + FR)**, Canadian Nutrition Facts / *Valeur nutritive*, **FOP Magnifying Glass** (`High in / Élevé en` Sat Fat/Sugars/Sodium), metric net qty.

 7. **`JP_CAA` (Japan — Food Labeling Act)**: **Japanese** mandatory, min **8pt** (`5.5pt` if `<=150 cm²`), **9 Mandatory Allergens** + Salt Equivalent, *Ikkatsu Hyoji* box layout.

 8. **`BR_ANVISA` (Brazil — RDC 429/2020)**: **Portuguese** mandatory, **FoPNL *Lupa* (Magnifying Glass)** `"ALTO EM"` on top half of PDP, Nutrition per 100g & per serving + `%VD`, `"ALÉRGICOS: CONTÉM..."`.

 9. **`SG_SFA` (Singapore — SFA / HPB)**: **English** mandatory, min **1.5mm** height, **Nutri-Grade (A/B/C/D)** FOP badge for beverages, SG importer address.

10. **`CN_SAMR` (China — GB 7718 / GB 28050)**: **Simplified Chinese** mandatory, min **1.8mm** text height, Nutrition Facts (**Energy kJ** + Sodium + `%NRV`), **SC License No.**, 8 allergen categories.

## 5. One-Click Auto-Fix & Client-Side Export

* **AI Auto-Fix**: Enlarges undersized text to the legal `pt` equivalent of the country's `mm` minimum, injects missing mandatory symbols inside the safe zone, bolds allergens, and nudges elements out of the 4mm danger zone.

* **Export (`ExportModal.tsx`)**: Client-side `pdf-lib` export generating:

  1. **Print-Ready PDF** (300 DPI rasterized canvas + 3mm bleed + corner crop marks).

  2. **Compliance Audit Certificate PDF** (1-page summary of Product, Country, PDP $\text{cm}^2$, Font/Symbol/Allergen Pass/Fail, Timestamp).

## 6. Fast Execution Order

1. Build `units.ts`, `document.ts`, `countries.ts`, `symbols.ts`, `validator.ts`, and `demo-projects.ts`.

2. Build `store.ts` + `CanvasViewport.tsx` + nodes + `FloatingToolbar.tsx`.

3. Build `TopBar`, `LeftRail`, `SideDrawer`, `RightInspector`, `BottomBar`, `ExportModal`, `NutritionModal`, and `autofix.ts`.

4. Run `npm run build` once to verify zero TypeScript/SSR errors and fix any issues immediately.