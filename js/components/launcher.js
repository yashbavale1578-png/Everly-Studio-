import { COUNTRY_LIST, COUNTRY_RULES } from "../engine/regulations/countries.js";
import { pdpAreaCm2, roundTo } from "../engine/units.js";
import { PRIMARY_NAV_PAGES, SITE_PAGES, shouldDisplayCookieBanner } from "../engine/typography.js";
import { isSafeImageSrc } from "../engine/security.js";
import { mountReactIslands, unmountReactIslands } from "../react/mountReactIslands.js";
import { store } from "../state.js";

const REGION_MAP = {
  IN_FSSAI: "APAC",
  AU_FSANZ: "APAC",
  JP_CAA: "APAC",
  SG_SFA: "APAC",
  CN_SAMR: "APAC",
  US_FDA: "AMERICAS",
  CA_CFIA: "AMERICAS",
  BR_ANVISA: "AMERICAS",
  DE_EU_LMIV: "EUROPE",
  UK_FSA: "EUROPE"
};

const GOOGLE_G_SVG = `
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
  </svg>
`;

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getSafeProjectName(proj) {
  if (!proj) return "Untitled Package";
  if (typeof proj.name === "string" && proj.name.trim() && proj.name !== "[object Object]") {
    return proj.name.trim();
  }
  if (proj.name && typeof proj.name === "object" && typeof proj.name.name === "string") {
    return proj.name.name;
  }
  return proj.title || "Untitled Package";
}

function getThumb(doc) {
  const img = doc.nodes?.find((n) => n.type === "image" && n.visible && isSafeImageSrc(n.src));
  return img ? img.src : "/assets/masala-chips.svg";
}

function renderHeader(state) {
  const logoSrc = state.theme === "dark" ? "/assets/logo-dark.png" : "/assets/logo-light.png";
  const isAuthed = Boolean(state.userProfile);

  const navLinks = PRIMARY_NAV_PAGES
    .map((p) => {
      const active = state.activePage === p.id ? "active" : "";
      const lock = p.id === "pricing" && !isAuthed ? " 🔒" : "";
      return `<button type="button" class="nav-link ${active}" data-nav="${p.id}">${esc(p.label)}${lock}</button>`;
    })
    .join("");

  const avatarHtml = state.userProfile?.photoURL
    ? `<img src="${esc(state.userProfile.photoURL)}" alt="" class="user-avatar" referrerpolicy="no-referrer" />`
    : `<span class="user-avatar-fallback">${esc((state.userProfile?.displayName || "U").slice(0, 1).toUpperCase())}</span>`;

  const authControls = isAuthed
    ? `<button type="button" class="user-chip" data-nav="login" title="Account & Google Sign-In">
         ${avatarHtml}
         <span class="user-chip-name">${esc(state.userProfile.displayName)}</span>
         <span class="user-chip-tier font-mono">${esc((state.userProfile.planTier || "FREE").toUpperCase())}</span>
       </button>
       <button type="button" class="btn btn-outline btn-sm" id="btn-signout">Sign Out</button>`
    : `<button type="button" class="btn btn-google-sm" data-nav="login">
         ${GOOGLE_G_SVG}
         <span>Google Sign In</span>
       </button>`;

  return `
    <a href="#main-content" class="skip-link">Skip to main content</a>
    <header class="site-header">
      <div id="scroll-progress-bar" class="scroll-progress" style="width: 4%"></div>
      <button type="button" class="brand-btn" data-nav="home" aria-label="Everly Studio Home">
        <img src="${logoSrc}" alt="Everly Studio Logo" />
      </button>
      <nav class="primary-nav" aria-label="Primary Navigation">
        ${navLinks}
      </nav>
      <div class="header-actions">
        <button type="button" class="btn btn-outline btn-sm" id="btn-theme-toggle" aria-label="Toggle dark mode">
          ${state.theme === "dark" ? "☀ Light" : "☾ Dark"}
        </button>
        ${authControls}
        <button type="button" class="btn btn-primary btn-sm" id="btn-new-dieline">
          ${isAuthed ? "+ New Design" : "🔒 New Design"}
        </button>
      </div>
    </header>
  `;
}

function renderHomePage(state) {
  const isAuthed = Boolean(state.userProfile);
  const previewRule = COUNTRY_RULES[state.homePreviewCountry] || COUNTRY_RULES.IN_FSSAI;
  const sampleArea = 266;

  const categories = [
    { id: "ALL", label: "All Packaging" },
    { id: "SNACKS", label: "Snacks & Pouches" },
    { id: "BEVERAGES", label: "Beverage Cans" },
    { id: "DAIRY", label: "Dairy & Cartons" },
    { id: "EXPORT", label: "Export Labels" }
  ];

  const catHtml = categories
    .map((c) => `<button type="button" class="cat-pill ${state.homeCategory === c.id ? "active" : ""}" data-home-cat="${c.id}">${esc(c.label)}</button>`)
    .join("");

  const previewBtns = COUNTRY_LIST.slice(0, 6)
    .map((c) => `<button type="button" class="btn btn-sm ${state.homePreviewCountry === c.code ? "btn-primary" : "btn-outline"}" data-preview-country="${c.code}">${esc(c.flagCode)} · ${esc(c.name)}</button>`)
    .join("");

  const filteredProjects = state.projects.filter((p) => {
    if (state.homeCategory === "ALL") return true;
    const t = getSafeProjectName(p).toLowerCase();
    if (state.homeCategory === "SNACKS") return t.includes("chip") || t.includes("masala") || t.includes("choc");
    if (state.homeCategory === "BEVERAGES") return t.includes("matcha") || t.includes("latte");
    if (state.homeCategory === "DAIRY") return t.includes("milk") || t.includes("oat");
    return true;
  });

  const tplCards = filteredProjects
    .map((proj) => {
      const rule = COUNTRY_RULES[proj.country] || COUNTRY_RULES.IN_FSSAI;
      const projName = getSafeProjectName(proj);
      const isCustom = String(proj.id || "").startsWith("custom-") || String(proj.id || "").startsWith("imported-");
      return `
        <article class="tpl-card card-hover">
          <div class="tpl-art">
            <img src="${esc(getThumb(proj))}" alt="${esc(projName)}" />
          </div>
          <div class="tpl-body">
            <div style="display:flex;justify-content:space-between;font-size:0.74rem;" class="font-mono muted-text">
              <span>${esc(rule.shortLabel)}</span>
              <span>${proj.widthMm}×${proj.heightMm} mm</span>
            </div>
            <h3 style="margin:0;font-size:1rem;font-weight:700;">${esc(projName)}</h3>
            <div style="display:flex;gap:8px;align-items:center;">
              <button type="button" class="btn btn-primary btn-sm" style="flex:1;" data-open-project="${esc(proj.id)}">
                ${isAuthed ? "Open in Editor" : "Sign in to customize"}
              </button>
              ${isCustom && isAuthed ? `<button type="button" class="btn btn-outline btn-sm" data-delete-project="${esc(proj.id)}" title="Delete project" style="color:var(--rose);">🗑</button>` : ""}
            </div>
          </div>
        </article>
      `;
    })
    .join("");

  return `
    <div class="section-stack">
      <section class="hero">
        <div class="pill-badge">Built for Companies &amp; Government Regulatory Audits</div>
        <h1>Design <span class="font-editorial">compliant</span> packaging, effortlessly.</h1>
        <p class="lead">
          Everly Studio combines a Canva-style visual packaging editor with live government labeling rules across 10 global markets—so brands design faster and regulators verify with confidence.
        </p>
        <div class="hero-ctas">
          ${isAuthed ? `
            <button type="button" class="btn btn-primary" id="hero-start-btn">
              Start designing for free
            </button>
          ` : `
            <button type="button" class="btn btn-google-hero" data-nav="login">
              ${GOOGLE_G_SVG}
              <span>Sign in with Google to start designing</span>
            </button>
          `}
          <button type="button" class="btn btn-outline" data-nav="jurisdictions">
            Explore 10 Jurisdictions →
          </button>
        </div>
        <div class="category-pills">${catHtml}</div>
        <div class="grid-4" style="width:100%;text-align:left;margin-top:8px;">
          <div class="card card-hover">
            <div class="metric-title">10 Jurisdictions</div>
            <p class="muted-text" style="margin:0;">FSSAI · FDA · EU LMIV · CAA · ANVISA · CFIA · FSANZ · UK · SFA · SAMR</p>
          </div>
          <div class="card card-hover">
            <div class="metric-title">Canva-Grade Studio</div>
            <p class="muted-text" style="margin:0;">Collapsible drawers, layers, inline text, shapes, uploads, undo/redo &amp; smart guides</p>
          </div>
          <div class="card card-hover">
            <div class="metric-title">Instant Audit</div>
            <p class="muted-text" style="margin:0;">Collapsible regulatory inspector with real-time scoring &amp; 1-click Auto-Fix</p>
          </div>
          <div class="card card-hover">
            <div class="metric-title">Press-Ready Export</div>
            <p class="muted-text" style="margin:0;">Print-ready PDFs, high-res PNG/JPG, project JSON, and compliance scorecards</p>
          </div>
        </div>
      </section>

      <section>
        <div class="section-header">
          <div>
            <h2>Templates &amp; Your Packaging Projects</h2>
            <p class="muted-text" style="margin:0;">Start from pre-calibrated food and beverage die-lines built for real-world compliance.</p>
          </div>
          <div style="display:flex;gap:8px;">
            <button type="button" class="btn btn-outline btn-sm" id="tpl-prev">←</button>
            <button type="button" class="btn btn-outline btn-sm" id="tpl-next">→</button>
          </div>
        </div>
        <div class="carousel-track" id="tpl-carousel">${tplCards}</div>
      </section>

      <section class="card" style="padding:28px;">
        <div class="section-header" style="margin-bottom:18px;">
          <div>
            <div class="font-mono muted-text" style="font-size:0.72rem;text-transform:uppercase;margin-bottom:4px;">Try it now · Live Jurisdiction Preview</div>
            <h2 style="margin:0;font-size:1.5rem;">See how rules adapt across 10 markets</h2>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;">${previewBtns}</div>
        </div>
        <div class="grid-4">
          <div class="card" style="background:var(--bg);padding:16px;">
            <div class="font-mono muted-text" style="font-size:0.68rem;text-transform:uppercase;">Authority &amp; Statute</div>
            <div style="font-weight:700;margin:6px 0 4px;">${esc(previewRule.authority)}</div>
            <div class="muted-text" style="font-size:0.78rem;">${esc(previewRule.regulationCitation)}</div>
          </div>
          <div class="card" style="background:var(--bg);padding:16px;">
            <div class="font-mono muted-text" style="font-size:0.68rem;text-transform:uppercase;">Language Mandate</div>
            <div style="font-weight:700;margin:6px 0 4px;">${esc(previewRule.languageLabel)}</div>
            <div class="muted-text" style="font-size:0.78rem;">${esc(previewRule.languageHint)}</div>
          </div>
          <div class="card" style="background:var(--bg);padding:16px;">
            <div class="font-mono muted-text" style="font-size:0.68rem;text-transform:uppercase;">Min Type Floor (140×190mm)</div>
            <div style="font-weight:700;margin:6px 0 4px;" class="font-mono">Body ${previewRule.getMinBodyHeightMm(sampleArea)}mm · Net ${previewRule.getMinNetQtyHeightMm(sampleArea)}mm</div>
            <div class="muted-text" style="font-size:0.78rem;">Metric: ${esc(previewRule.heightMetric)}</div>
          </div>
          <div class="card" style="background:var(--bg);padding:16px;display:flex;flex-direction:column;justify-content:space-between;">
            <div>
              <div class="font-mono muted-text" style="font-size:0.68rem;text-transform:uppercase;">Mandatory Roles</div>
              <div style="font-weight:700;margin:6px 0;">${previewRule.mandatoryRoles.length} Required Blocks</div>
            </div>
            <button type="button" class="nav-link" style="text-align:left;padding:0;font-size:0.78rem;" data-nav="jurisdictions">Full 10-country matrix →</button>
          </div>
        </div>
      </section>

      <!-- Live React 18 Interactive Compliance & Packaging Simulator Island -->
      <div id="react-compliance-lab-root" class="react-island-host"></div>

      <section>
        <div class="section-header">
          <div>
            <h2>All the tools to design &amp; verify like a pro</h2>
            <p class="muted-text" style="margin:0;">Every tool inside Everly Studio is built for real-world packaging production and government regulatory inspection.</p>
          </div>
          <button type="button" class="btn btn-outline btn-sm" data-nav="platform">Explore all features →</button>
        </div>
        <div class="grid-3">
          ${[
            ["1-Click Fix", "Auto-Fix Typography & Safe Zones", "Automatically scale undersized text to exact statutory millimeter minimums and keep artwork safely inside trim margins."],
            ["Smart Tables", "Nutrition & Allergen Builder", "Generate compliant nutrition panels and properly formatted allergen statements for FDA, FSSAI, EU, or bilingual Canada."],
            ["FOP Symbols", "Mandatory Government Marks", "Drop in Veg/Non-Veg marks, Singapore Nutri-Grade, Brazil ALTO EM, or Canada High-In symbols with placement checks."],
            ["10 Markets", "Multi-Market Label Translator", "Convert units and localize mandatory headings across English, German, French, Japanese, Portuguese, and Simplified Chinese."],
            ["Regulator View", "Official Compliance Scorecard", "Inspect every rule with exact statute citations and export a traceable audit report for internal sign-off or regulator review."],
            ["Press Export", "Print-Ready Die-Lines & Bleed", "Soft-proof CMYK ink coverage and export clean print-ready PDFs and high-res PNGs with bleed and safe-zone guides."]
          ].map(([tag, title, desc]) => `
            <div class="card card-hover">
              <div class="font-mono muted-text" style="font-size:0.7rem;text-transform:uppercase;margin-bottom:8px;">${tag}</div>
              <h3 style="margin:0 0 8px;font-size:1.05rem;font-weight:700;">${title}</h3>
              <p class="muted-text" style="margin:0;">${desc}</p>
            </div>
          `).join("")}
        </div>
      </section>
    </div>
  `;
}

function renderJurisdictionsPage(state) {
  const area = roundTo(pdpAreaCm2(state.calcWidthMm, state.calcHeightMm), 1);
  const filtered = COUNTRY_LIST.filter((c) => {
    const matchReg = state.regionFilter === "ALL" || REGION_MAP[c.code] === state.regionFilter;
    const q = state.jurisdictionQuery.trim().toLowerCase();
    const matchQ = !q || c.name.toLowerCase().includes(q) || c.authority.toLowerCase().includes(q) || c.regulationCitation.toLowerCase().includes(q);
    return matchReg && matchQ;
  });

  return `
    <div class="section-stack" style="gap:36px;">
      <div>
        <div class="font-mono muted-text" style="font-size:0.75rem;margin-bottom:8px;">10 Statutory Food &amp; Beverage Labeling Frameworks</div>
        <h1 style="font-size:clamp(2rem,4vw,3rem);margin:0 0 12px;">Global <span class="font-editorial">Regulatory</span> Jurisdictions</h1>
        <p class="lead muted-text">Inspect statutory authorities, live millimeter font floors, allergen lists, and recent 2025–2027 enforcement updates across all 10 supported markets.</p>
      </div>

      <section class="card">
        <div class="section-header" style="margin-bottom:14px;">
          <div>
            <h2 style="font-size:1.25rem;margin:0;">Interactive PDP Area &amp; Font-Height Calculator</h2>
            <p class="muted-text" style="margin:4px 0 0;">Adjust physical package dimensions in millimeters to recalculate statutory floors below.</p>
          </div>
          <div class="font-mono" style="font-size:1.25rem;font-weight:800;">PDP Area: ${area} cm²</div>
        </div>
        <div class="grid-2">
          <div class="input-box">
            <label for="calc-w">Width (mm)</label>
            <input id="calc-w" type="number" min="20" max="600" value="${state.calcWidthMm}" />
          </div>
          <div class="input-box">
            <label for="calc-h">Height (mm)</label>
            <input id="calc-h" type="number" min="20" max="600" value="${state.calcHeightMm}" />
          </div>
        </div>
      </section>

      <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;">
        <div style="display:flex;flex-wrap:wrap;gap:8px;">
          ${["ALL", "APAC", "AMERICAS", "EUROPE"].map((r) => `<button type="button" class="cat-pill ${state.regionFilter === r ? "active" : ""}" data-region="${r}">${r}</button>`).join("")}
        </div>
        <div class="input-box" style="min-width:260px;">
          <label for="jur-search">Search Jurisdiction</label>
          <input id="jur-search" type="text" value="${esc(state.jurisdictionQuery)}" placeholder="FSSAI, FDA, EU, China..." />
        </div>
      </div>

      <div class="grid-2">
        ${filtered.map((c) => `
          <article class="card card-hover" style="display:flex;flex-direction:column;gap:12px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span class="font-mono" style="font-size:0.75rem;font-weight:700;">${esc(c.flagCode)} · ${esc(c.authority)}</span>
              <span class="pill-badge font-mono">${esc(c.languageLabel)}</span>
            </div>
            <h3 style="margin:0;font-size:1.25rem;font-weight:800;">${esc(c.name)}</h3>
            <p class="muted-text" style="margin:0;">${esc(c.regulationCitation)}</p>
            <div class="grid-2" style="gap:10px;">
              <div class="card" style="background:var(--bg);padding:12px;">
                <div class="font-mono muted-text" style="font-size:0.65rem;">MIN BODY HEIGHT</div>
                <div class="font-mono" style="font-weight:800;font-size:1.05rem;">${c.getMinBodyHeightMm(area)} mm</div>
              </div>
              <div class="card" style="background:var(--bg);padding:12px;">
                <div class="font-mono muted-text" style="font-size:0.65rem;">MIN NET QTY HEIGHT</div>
                <div class="font-mono" style="font-weight:800;font-size:1.05rem;">${c.getMinNetQtyHeightMm(area)} mm</div>
              </div>
            </div>
            <div class="muted-text" style="font-size:0.78rem;"><strong>Allergens tracked:</strong> ${esc(c.allergenKeywords.slice(0, 6).join(", "))}...</div>
            <div class="muted-text" style="font-size:0.78rem;"><strong>Rule hint:</strong> ${esc(c.languageHint)}</div>
          </article>
        `).join("")}
      </div>
    </div>
  `;
}

function renderLoginPage(state) {
  const logoSrc = state.theme === "dark" ? "/assets/logo-dark.png" : "/assets/logo-light.png";
  const skus = [
    { name: "Aarav Masala Chips", meta: "India · FSSAI & LMPC · 140×190 mm", img: "/assets/masala-chips.svg" },
    { name: "SunValley Oat Milk", meta: "US · FDA 21 CFR 101 · 120×185 mm", img: "/assets/oat-milk.svg" },
    { name: "Kuro Matcha Latte", meta: "Japan · CAA Food Labeling · 130×175 mm", img: "/assets/matcha-latte.svg" }
  ];
  const sku = skus[state.collageSkuIndex % skus.length];
  const user = state.userProfile;

  return `
    <div>
      ${state.authRedirectNotice ? `<div class="card" style="margin-bottom:16px;border-color:var(--amber);color:var(--amber);font-size:0.85rem;">🔒 ${esc(state.authRedirectNotice)}</div>` : ""}
      <div class="login-split">
        <div class="login-left">
          ${user ? `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
              <img src="${logoSrc}" alt="Everly Studio" style="height:30px;object-fit:contain;" />
              <span class="badge-pass">Firebase Auth Active</span>
            </div>
            <div class="google-signedin-card">
              ${user.photoURL
                ? `<img src="${esc(user.photoURL)}" alt="" class="google-profile-photo" referrerpolicy="no-referrer" />`
                : `<div class="google-profile-initial">${esc((user.displayName || "U").slice(0, 1).toUpperCase())}</div>`
              }
              <div style="min-width:0;">
                <div style="font-weight:800;font-size:1.1rem;">${esc(user.displayName)}</div>
                <div class="muted-text font-mono" style="font-size:0.78rem;overflow:hidden;text-overflow:ellipsis;">${esc(user.email)}</div>
                <div class="font-mono" style="font-size:0.7rem;color:var(--emerald);margin-top:4px;">
                  Provider: ${esc(user.authProvider === "google" ? "Google Account (Firebase)" : user.authProvider || "Firebase")} · Plan: ${esc((user.planTier || "free").toUpperCase())}
                </div>
              </div>
            </div>
            <div style="display:flex;flex-direction:column;gap:10px;">
              <button type="button" class="btn btn-primary" id="btn-open-workspace" style="width:100%;height:46px;">
                Open Packaging Studio →
              </button>
              <button type="button" class="btn btn-google" id="btn-google-signin" ${state.authBusy ? "disabled" : ""}>
                ${GOOGLE_G_SVG}
                <span>${state.authBusy ? "Connecting to Google..." : "Switch Google Account"}</span>
              </button>
              <div style="display:flex;gap:8px;">
                <button type="button" class="btn btn-outline btn-sm" id="btn-account-export-data" style="flex:1;">⬇ Export My Data</button>
                <button type="button" class="btn btn-outline btn-sm" data-nav="privacy" style="flex:1;">Privacy &amp; Rights</button>
              </div>
              <button type="button" class="btn btn-outline" id="btn-login-signout" style="width:100%;height:42px;color:var(--rose);">
                Sign out
              </button>
            </div>
          ` : state.loginSubView === "credentials" ? `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
              <img src="${logoSrc}" alt="Everly Studio" style="height:30px;object-fit:contain;" />
              <div class="seg-control">
                <button type="button" class="seg-btn ${state.authMode === "signin" ? "active" : ""}" data-auth-mode="signin">Sign in</button>
                <button type="button" class="seg-btn ${state.authMode === "register" ? "active" : ""}" data-auth-mode="register">Create account</button>
              </div>
            </div>
            <div>
              <div class="google-auth-eyebrow">
                ${GOOGLE_G_SVG}
                <span>Google Sign-In · Firebase Authentication</span>
              </div>
              <h1 style="margin:6px 0 6px;font-size:1.75rem;font-weight:800;">${state.authMode === "signin" ? "Sign in to Everly Studio" : "Create your studio account"}</h1>
              <p class="muted-text" style="margin:0;">Use your Google account to unlock the Canva-style packaging editor, cloud profile sync, and 10-market compliance audits.</p>
            </div>
            <button type="button" class="btn btn-google" id="btn-google-signin" ${state.authBusy ? "disabled" : ""}>
              ${GOOGLE_G_SVG}
              <span>${state.authBusy ? "Opening Google Sign-In..." : "Continue with Google"}</span>
            </button>
            <div class="auth-divider"><span>or continue with email &amp; password</span></div>
            <form id="auth-form" style="display:flex;flex-direction:column;gap:12px;">
              ${state.authMode === "register" ? `
                <div class="grid-2" style="gap:10px;">
                  <div class="input-box"><label for="auth-name">Full Name</label><input id="auth-name" type="text" placeholder="Aarav Mehta" /></div>
                  <div class="input-box"><label for="auth-org">Organization</label><input id="auth-org" type="text" placeholder="Everly CPG Studio" /></div>
                </div>
              ` : ""}
              <div class="input-box">
                <label for="auth-email">Work Email</label>
                <input id="auth-email" type="email" placeholder="you@company.com" required />
              </div>
              <div class="input-box">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <label for="auth-pass">Password</label>
                  <button type="button" id="btn-forgot-pass" style="font-size:0.72rem;color:var(--muted);text-decoration:underline;">Forgot password?</button>
                </div>
                <input id="auth-pass" type="password" placeholder="Minimum 8 characters" required />
              </div>
              ${state.authMode === "register" ? `
                <label class="legal-consent-check">
                  <input id="auth-accept-legal" type="checkbox" required />
                  <span>I have read and accept the <button type="button" class="inline-legal-link" data-nav="terms">Terms &amp; Conditions</button> and <button type="button" class="inline-legal-link" data-nav="privacy">Privacy Policy</button> (non-legal-advice notice included).</span>
                </label>
              ` : ""}
              ${state.authError ? `<div class="auth-error-box">${esc(state.authError)}</div>` : ""}
              <button type="submit" class="btn btn-primary" style="width:100%;height:46px;" ${state.authBusy ? "disabled" : ""}>
                ${state.authBusy ? "Authenticating..." : state.authMode === "signin" ? "Sign in with Email" : "Create Account"}
              </button>
            </form>
            <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.74rem;" class="muted-text">
              <button type="button" data-nav="privacy" style="text-decoration:underline;">Privacy &amp; Data Notice</button>
              <button type="button" id="btn-guest-preview" style="text-decoration:underline;">Offline preview mode</button>
            </div>
          ` : `
            <div>
              <h2 style="margin:0 0 8px;">Reset your password</h2>
              <p class="muted-text">Enter your account email to receive a Firebase password reset link.</p>
            </div>
            <div class="input-box"><label for="reset-email">Work Email</label><input id="reset-email" type="email" placeholder="you@company.com" /></div>
            ${state.resetPasswordNotice ? `<div style="color:var(--emerald);font-size:0.82rem;">${esc(state.resetPasswordNotice)}</div>` : ""}
            <button type="button" class="btn btn-primary" id="btn-send-reset" style="width:100%;height:44px;" ${state.authBusy ? "disabled" : ""}>Send reset link</button>
            <button type="button" class="btn btn-outline btn-sm" id="btn-back-login">Back to sign in</button>
          `}
        </div>

        <div class="login-right">
          <div>
            <div class="pill-badge" style="background:rgba(255,255,255,0.08);border-color:rgba(255,255,255,0.14);color:#EDEBE0;">✓ Connected to Firebase Auth &amp; Firestore</div>
            <h2 style="font-size:1.85rem;margin:14px 0 8px;">Every label, verified before press.</h2>
            <p style="color:rgba(237,235,224,0.68);font-size:0.9rem;line-height:1.5;margin:0;">
              Built for CPG brands and government regulatory teams to design, audit, and approve food &amp; beverage packaging.
            </p>
          </div>
          <div style="padding:18px;border-radius:18px;background:#111114;border:1px solid rgba(255,255,255,0.12);display:flex;flex-direction:column;gap:14px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
              <div style="display:flex;align-items:center;gap:12px;">
                <div style="width:48px;height:48px;border-radius:10px;background:#010101;padding:6px;display:flex;align-items:center;justify-content:center;">
                  <img src="${sku.img}" alt="${esc(sku.name)}" style="max-width:100%;max-height:100%;" />
                </div>
                <div>
                  <div style="font-weight:700;font-size:0.95rem;">${esc(sku.name)}</div>
                  <div class="font-mono" style="font-size:0.72rem;color:rgba(237,235,224,0.6);">${esc(sku.meta)}</div>
                </div>
              </div>
              <span class="badge-pass">100/100 PASS</span>
            </div>
            <div class="grid-2" style="gap:8px;font-size:0.78rem;">
              <div style="padding:8px 10px;border-radius:10px;background:rgba(255,255,255,0.05);">✓ Real Google OAuth 2.0</div>
              <div style="padding:8px 10px;border-radius:10px;background:rgba(255,255,255,0.05);">✓ Canva Visual Editor</div>
              <div style="padding:8px 10px;border-radius:10px;background:rgba(255,255,255,0.05);">✓ 10-Market Audit Engine</div>
              <div style="padding:8px 10px;border-radius:10px;background:rgba(255,255,255,0.05);">✓ 4mm Safe Zone &amp; Bleed</div>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span class="font-mono" style="font-size:0.72rem;color:rgba(237,235,224,0.5);">Sample ${state.collageSkuIndex + 1} of 3</span>
              <button type="button" class="btn btn-outline btn-sm" id="btn-next-sku" style="border-color:rgba(255,255,255,0.2);color:#EDEBE0;">Next sample →</button>
            </div>
          </div>
          <div class="font-mono" style="display:flex;justify-content:space-between;font-size:0.72rem;color:rgba(237,235,224,0.5);">
            <span>Google OAuth · Firestore Synced</span>
            <span>10 Markets Ready</span>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderPricingPage(state) {
  const billing = state.pricingBilling || "annual";
  const currency = state.pricingCurrency || "USD";
  const seats = Math.max(1, Math.min(25, Number(state.pricingSeats) || 1));
  const openFaq = state.pricingOpenFaq ?? 0;
  const user = state.userProfile;
  const activeTier = user?.planTier || null;

  const RATES = {
    USD: { sym: "$", proMonthly: 49, proAnnual: 39 },
    INR: { sym: "₹", proMonthly: 3799, proAnnual: 2999 },
    EUR: { sym: "€", proMonthly: 45, proAnnual: 36 }
  };
  const r = RATES[currency] || RATES.USD;
  const unitPro = billing === "annual" ? r.proAnnual : r.proMonthly;
  const totalPro = (unitPro * seats).toLocaleString("en-US");
  const savingsPct = Math.round(((r.proMonthly - r.proAnnual) / r.proMonthly) * 100);

  const matrixGroups = [
    {
      category: "Visual Studio & Canva-Grade Editor",
      rows: [
        ["Custom Packaging SKUs", "Up to 3 SKUs", "Unlimited", "Unlimited"],
        ["Custom Resolutions (px / mm / cm / in)", "✓", "✓", "✓"],
        ["Curved Text, Text Effects & Photo Frames", "✓", "✓", "✓"],
        ["Rulers, Draggable Guides & Freehand Auto-Shape", "✓", "✓", "✓"],
        ["Brand Kits & Palette Shuffle", "6 presets", "Unlimited + Custom", "Org-wide Locked Kits"]
      ]
    },
    {
      category: "10-Jurisdiction Regulatory Compliance",
      rows: [
        ["Live 10-Market Deterministic Validator", "✓", "✓", "✓"],
        ["1-Click Regulatory Auto-Fix", "Preview", "Unlimited", "Unlimited + Batch"],
        ["Multi-Market Label Translator (10 Languages)", "—", "✓", "✓"],
        ["AI Regulatory Copilot Q&A", "—", "Included", "Dedicated Router / Custom"],
        ["Custom Statutory Rulebooks", "—", "—", "✓"]
      ]
    },
    {
      category: "Pre-Press & Export",
      rows: [
        ["PNG, JPG & Print PDF Export", "Up to 300 DPI", "Up to 600 DPI", "Up to 600 DPI"],
        ["3mm Bleed, 4mm Safe Zone & CMYK Soft-Proof", "✓", "✓", "✓"],
        ["Traceable Compliance Audit Scorecard (.json)", "Summary", "Full Report", "Formal Audit Archive"]
      ]
    },
    {
      category: "Identity, Security & Governance",
      rows: [
        ["Google OAuth 2.0 & Firebase Auth", "✓", "✓", "✓ + Enterprise SSO"],
        ["Firestore Role-Based Plan & Admin Controls", "Single User", "Up to 25 Seats", "Multi-Tenant + Admins"],
        ["Full Data Portability (Export / Erase)", "✓", "✓", "✓ + DPA & Procurement"]
      ]
    }
  ];

  const faqs = [
    [
      "How does plan activation work with Firebase?",
      "Your workspace tier (Free, Pro, or Enterprise) is enforced directly through Firestore security rules on your verified user profile. Upgrades are provisioned server-side or by your organization admin—never via client-side tampering."
    ],
    [
      "Do automated compliance checks replace regulatory legal review?",
      "No. Everly Studio checks statutory font heights, mandatory blocks, safe zones, and allergen formatting across 10 markets to catch errors early, but final legal sign-off before commercial printing remains with qualified regulatory counsel."
    ],
    [
      "Can I export my designs and data if I cancel?",
      "Yes. Your packaging designs stay editable as standard .everly.json files and high-res PNG/JPG/PDF exports, and you can export or erase all browser-stored workspace data anytime from the Privacy & Data Rights Center."
    ],
    [
      "Which 10 global markets are built in?",
      "India (FSSAI & LMPC), United States (FDA 21 CFR 101), EU / Germany (LMIV 1169/2011), UK (FSA), Canada (CFIA Bilingual), Australia & NZ (FSANZ), Japan (CAA), Brazil (ANVISA RDC 429), Singapore (SFA Nutri-Grade), and China (SAMR GB 7718)."
    ],
    [
      "How do CPG teams or government agencies purchase Enterprise?",
      "Enterprise and government licenses are quoted annually based on seat count and custom rulebook requirements, with procurement invoicing and dedicated Firebase tenant configuration."
    ]
  ];

  return `
    <div class="pricing-page">
      <section class="pricing-hero">
        <div class="pill-badge font-mono">TRANSPARENT LICENSING · 10 GLOBAL JURISDICTIONS</div>
        <h1>Simple pricing for <span class="font-editorial">compliant</span> packaging.</h1>
        <p class="lead muted-text">
          Start designing free in your browser. Upgrade when your brand needs unlimited SKUs, 1-click multi-market Auto-Fix, and 600 DPI press workflows.
        </p>

        ${user ? `
          <div class="pricing-status-pill">
            <span class="dot-pass"></span>
            <span>Signed in as <strong>${esc(user.displayName)}</strong> · Active plan: <strong class="font-mono">${esc((activeTier || "free").toUpperCase())}</strong></span>
          </div>
        ` : ""}

        <div class="pricing-controls-row">
          <div class="pricing-toggle" role="group" aria-label="Billing interval">
            <button type="button" class="pricing-toggle-btn ${billing === "monthly" ? "active" : ""}" data-pricing-billing="monthly">Monthly</button>
            <button type="button" class="pricing-toggle-btn ${billing === "annual" ? "active" : ""}" data-pricing-billing="annual">
              Annual <span class="pricing-save-pill">Save ${savingsPct}%</span>
            </button>
          </div>
          <div class="pricing-currency" role="group" aria-label="Currency">
            ${["USD", "INR", "EUR"].map((c) => `
              <button type="button" class="pricing-cur-btn ${currency === c ? "active" : ""}" data-pricing-currency="${c}">${c}</button>
            `).join("")}
          </div>
        </div>
      </section>

      <section class="pricing-grid">
        <!-- Tier 1: Starter -->
        <article class="pricing-card ${activeTier === "free" ? "is-current" : ""}">
          <div class="pricing-card-head">
            <div class="pricing-icp font-mono">FOR SOLO FOUNDERS &amp; INDIE SKUS</div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <h2>Starter</h2>
              ${activeTier === "free" ? `<span class="pricing-current-tag">Current</span>` : ""}
            </div>
            <p class="muted-text" style="margin:0;font-size:0.84rem;">Everything you need to design and audit your first regulated product labels.</p>
          </div>

          <div class="pricing-price-block">
            <div class="pricing-amount font-mono">${r.sym}0</div>
            <div class="pricing-cadence muted-text">Free forever · No card required</div>
          </div>

          <button type="button" class="btn btn-outline pricing-cta" data-pricing-action="free">
            ${activeTier === "free" ? "Open Packaging Studio →" : "Start designing free"}
          </button>

          <div class="pricing-divider"></div>
          <ul class="pricing-features">
            <li><span class="pf-check">✓</span><span>Full Canva-style millimeter &amp; pixel editor</span></li>
            <li><span class="pf-check">✓</span><span>Up to <strong>3 custom packaging SKUs</strong></span></li>
            <li><span class="pf-check">✓</span><span>Live 10-jurisdiction compliance scoring</span></li>
            <li><span class="pf-check">✓</span><span>Curved text, effects, photo frames &amp; rulers</span></li>
            <li><span class="pf-check">✓</span><span>PNG, JPG &amp; Print PDF export (up to 300 DPI)</span></li>
          </ul>
        </article>

        <!-- Tier 2: Brand Pro (Featured Elevated Middle Card) -->
        <article class="pricing-card featured ${activeTier === "pro" ? "is-current" : ""}">
          <div class="pricing-popular-badge font-mono">Most Popular</div>
          <div class="pricing-card-head">
            <div class="pricing-icp font-mono">FOR GROWING CPG BRANDS</div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <h2>Brand Pro</h2>
              ${activeTier === "pro" ? `<span class="pricing-current-tag">Current</span>` : ""}
            </div>
            <p class="muted-text" style="margin:0;font-size:0.84rem;">Ship export-ready packaging across 10 markets in minutes, not weeks.</p>
          </div>

          <div class="pricing-price-block">
            <div style="display:flex;align-items:baseline;gap:6px;">
              <span class="pricing-amount font-mono" id="pricing-pro-amount">${r.sym}${totalPro}</span>
              <span class="muted-text" style="font-size:0.82rem;">/ month</span>
            </div>
            <div class="pricing-cadence muted-text" id="pricing-pro-cadence">
              ${seats > 1 ? `${r.sym}${unitPro.toLocaleString("en-US")}/seat × ${seats} seats · ` : ""}${billing === "annual" ? `Billed annually (save ${savingsPct}%)` : "Billed monthly · Cancel anytime"}
            </div>
          </div>

          <button type="button" class="btn btn-primary pricing-cta" data-pricing-action="pro">
            ${activeTier === "pro" ? "Open Pro Workspace →" : "Request Brand Pro Access"}
          </button>

          <div class="pricing-divider"></div>
          <div class="pricing-includes-label">Everything in Starter, plus:</div>
          <ul class="pricing-features">
            <li><span class="pf-check">✓</span><span><strong>Unlimited packaging SKUs</strong> &amp; die-lines</span></li>
            <li><span class="pf-check">✓</span><span><strong>1-Click Regulatory Auto-Fix</strong> across all panels</span></li>
            <li><span class="pf-check">✓</span><span><strong>10-market label translator</strong> &amp; unit conversion</span></li>
            <li><span class="pf-check">✓</span><span><strong>600 DPI press exports</strong> &amp; CMYK soft-proofing</span></li>
            <li><span class="pf-check">✓</span><span>AI Regulatory Copilot compliance Q&amp;A</span></li>
            <li><span class="pf-check">✓</span><span>Full Brand Kits &amp; custom palette shuffle</span></li>
          </ul>
        </article>

        <!-- Tier 3: Government & Enterprise -->
        <article class="pricing-card ${activeTier === "enterprise" ? "is-current" : ""}">
          <div class="pricing-card-head">
            <div class="pricing-icp font-mono">FOR ENTERPRISES &amp; REGULATORS</div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <h2>Enterprise</h2>
              ${activeTier === "enterprise" ? `<span class="pricing-current-tag">Current</span>` : ""}
            </div>
            <p class="muted-text" style="margin:0;font-size:0.84rem;">Custom governance, statutory rulebooks, and procurement-ready licensing.</p>
          </div>

          <div class="pricing-price-block">
            <div class="pricing-amount font-mono">Custom</div>
            <div class="pricing-cadence muted-text">Annual contract · Multi-seat volume pricing</div>
          </div>

          <button type="button" class="btn btn-outline pricing-cta" data-pricing-action="enterprise">
            ${activeTier === "enterprise" ? "Open Enterprise Studio →" : "Contact Enterprise Desk"}
          </button>

          <div class="pricing-divider"></div>
          <div class="pricing-includes-label">Everything in Brand Pro, plus:</div>
          <ul class="pricing-features">
            <li><span class="pf-check">✓</span><span><strong>Isolated Firebase tenant</strong> &amp; Admin console</span></li>
            <li><span class="pf-check">✓</span><span><strong>Custom statutory rulebooks</strong> &amp; private marks</span></li>
            <li><span class="pf-check">✓</span><span>Formal traceable Compliance Audit Archives</span></li>
            <li><span class="pf-check">✓</span><span>SSO integration &amp; procurement invoicing</span></li>
            <li><span class="pf-check">✓</span><span>Dedicated onboarding &amp; rulebook migration</span></li>
          </ul>
        </article>
      </section>

      <!-- Interactive Seat Estimator Strip -->
      <section class="pricing-estimator">
        <div>
          <div class="font-mono muted-text" style="font-size:0.68rem;text-transform:uppercase;">TEAM SEAT ESTIMATOR · BRAND PRO</div>
          <div style="font-weight:700;font-size:0.98rem;margin-top:3px;">Planning for a packaging &amp; compliance team?</div>
        </div>
        <div class="estimator-controls">
          <label for="pricing-seats-slider" class="font-mono" style="font-size:0.8rem;" id="pricing-seats-label"><strong>${seats}</strong> ${seats === 1 ? "seat" : "seats"}</label>
          <input id="pricing-seats-slider" type="range" min="1" max="25" value="${seats}" data-sym="${r.sym}" data-unit="${unitPro}" data-billing="${billing}" data-savings="${savingsPct}" />
          <div class="font-mono" style="font-size:0.9rem;font-weight:700;min-width:110px;text-align:right;" id="pricing-seats-total">${r.sym}${totalPro}/mo</div>
        </div>
      </section>

      <!-- Full Feature Comparison Matrix -->
      <section class="pricing-matrix-section">
        <div style="text-align:center;margin-bottom:24px;">
          <h2 style="margin:0 0 6px;font-size:clamp(1.5rem,3vw,2.1rem);letter-spacing:-0.02em;">Compare every capability</h2>
          <p class="muted-text" style="margin:0;">Clear limits with zero hidden export watermarks or surprise overages.</p>
        </div>
        <div class="pricing-matrix-wrap">
          <table class="pricing-matrix">
            <thead>
              <tr>
                <th>Feature</th>
                <th>Starter</th>
                <th class="col-featured">Brand Pro</th>
                <th>Enterprise</th>
              </tr>
            </thead>
            <tbody>
              ${matrixGroups.map((g) => `
                <tr class="matrix-group-row"><td colspan="4">${esc(g.category)}</td></tr>
                ${g.rows.map(([feat, c1, c2, c3]) => `
                  <tr>
                    <td>${esc(feat)}</td>
                    <td class="${c1 === "✓" ? "cell-check" : c1 === "—" ? "cell-dash" : ""}">${esc(c1)}</td>
                    <td class="col-featured ${c2 === "✓" ? "cell-check" : c2 === "—" ? "cell-dash" : ""}">${esc(c2)}</td>
                    <td class="${c3 === "✓" ? "cell-check" : c3 === "—" ? "cell-dash" : ""}">${esc(c3)}</td>
                  </tr>
                `).join("")}
              `).join("")}
            </tbody>
          </table>
        </div>
      </section>

      <!-- Expandable FAQ Accordions -->
      <section class="pricing-faq-section">
        <div style="text-align:center;margin-bottom:22px;">
          <h2 style="margin:0 0 6px;font-size:clamp(1.4rem,2.8vw,2rem);letter-spacing:-0.02em;">Frequently asked questions</h2>
          <p class="muted-text" style="margin:0;">Straight answers on licensing, security, and regulatory scope.</p>
        </div>
        <div class="pricing-faq-list">
          ${faqs.map(([q, a], idx) => {
            const isOpen = openFaq === idx;
            return `
              <div class="faq-card ${isOpen ? "open" : ""}">
                <button type="button" class="faq-trigger" data-faq-idx="${idx}" aria-expanded="${isOpen ? "true" : "false"}">
                  <span>${esc(q)}</span>
                  <span class="faq-plus">${isOpen ? "−" : "+"}</span>
                </button>
                ${isOpen ? `<div class="faq-answer muted-text">${esc(a)}</div>` : ""}
              </div>
            `;
          }).join("")}
        </div>
      </section>

      <!-- Clean Bottom CTA -->
      <section class="pricing-bottom-cta">
        <div>
          <h2 style="margin:0 0 6px;font-size:1.5rem;">Ready to audit your next label before press?</h2>
          <p class="muted-text" style="margin:0;">Launch the visual millimeter editor free — upgrade anytime as your SKU catalog grows.</p>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          <button type="button" class="btn btn-primary" data-pricing-action="free">Open Packaging Studio</button>
          <button type="button" class="btn btn-outline" data-nav="jurisdictions">Explore 10 Markets →</button>
        </div>
      </section>
    </div>
  `;
}

function renderAboutPage(state) {
  const filter = state.aboutGalleryFilter || "all";
  const stepIdx = Math.max(0, Math.min(3, Number(state.aboutWorkflowStep) || 0));

  const GALLERY_ITEMS = [
    {
      id: "flatlay",
      cat: "craft",
      catLabel: "STUDIO CRAFT",
      span: "wide",
      src: "/assets/about/packaging-flatlay.jpg",
      title: "Tactile Material Systems",
      caption: "Matte pouches, oat milk cartons, embossed tins, and amber glass bottles — designed with real substrate margins from day one.",
      meta: "3mm Bleed · 4mm Safe Zone · CMYK Ready"
    },
    {
      id: "prepress",
      cat: "prepress",
      catLabel: "PRE-PRESS PROOFING",
      span: "std",
      src: "/assets/about/press-proof.jpg",
      title: "Loupe-Grade Pre-Flight",
      caption: "Inspect CMYK ink coverage, halftone balance, and hairline registration marks before artwork ever reaches offset or flexo plates.",
      meta: "Up to 600 DPI · Total Area Coverage Check"
    },
    {
      id: "dieline",
      cat: "craft",
      catLabel: "MILLIMETER PRECISION",
      span: "std",
      src: "/assets/about/design-craft.jpg",
      title: "Measured in Millimeters",
      caption: "Packaging lives in the physical world. Every fold line, principal display panel (cm²), and statutory x-height is computed in real mm.",
      meta: "mm / cm / in / px · Live Rulers & Guides"
    },
    {
      id: "shelf",
      cat: "retail",
      catLabel: "RETAIL SHELF IMPACT",
      span: "wide",
      src: "/assets/about/retail-shelf.jpg",
      title: "Built to Win the Aisle",
      caption: "Cohesive brand architecture across granola boxes, botanical tonics, matcha tins, and spice jars — compliant without sacrificing shelf presence.",
      meta: "22 Packaging Fonts · 6 Curated Pairings"
    },
    {
      id: "markets",
      cat: "markets",
      catLabel: "10 GLOBAL MARKETS",
      span: "wide",
      src: "/assets/about/global-markets.jpg",
      title: "One Label, Ten Jurisdictions",
      caption: "Switch seamlessly between FSSAI, U.S. FDA, EU LMIV, UK FSA, CFIA, FSANZ, Japan CAA, ANVISA, Singapore SFA, and China SAMR.",
      meta: "10 Deterministic Statutory Rulebooks"
    },
    {
      id: "studio",
      cat: "prepress",
      catLabel: "WORKSPACE ETHOS",
      span: "std",
      src: "/assets/about/hero-studio.jpg",
      title: "The Calibrated Packaging Desk",
      caption: "From first mood swatch and die-line sketch to verified compliance scorecard — everything lives inside one fast browser workspace.",
      meta: "Zero-Bloat Vanilla JS · Offline-Ready"
    }
  ];

  const visibleGallery = filter === "all" ? GALLERY_ITEMS : GALLERY_ITEMS.filter((g) => g.cat === filter);

  const WORKFLOW_STEPS = [
    {
      num: "01",
      label: "Calibrated Die-Line",
      title: "Start from exact physical dimensions — never arbitrary pixels.",
      desc: "Pick a preset pouch, carton, or beverage can — or dial in any custom width, height, and DPI up to 600. Everly automatically frames your 3mm outer bleed, 4mm safe zone, and Principal Display Panel area in cm².",
      img: "/assets/about/design-craft.jpg",
      badge: "MILLIMETER ENGINE",
      bullets: [
        "Supports mm, cm, inches, and pixels with smart proportional artwork scaling",
        "Draggable custom millimeter ruler guides and magnetic center/edge snapping",
        "Front and Back panel switching on one unified packaging document"
      ]
    },
    {
      num: "02",
      label: "Visual Typography",
      title: "Canva-grade creative speed with direct on-canvas editing.",
      desc: "Click any headline, ingredient list, or allergen block to edit right on the artwork. Style with 22 curated packaging fonts, curved seal text, 7 text effects, photo frames, freehand auto-shapes, and one-click Brand Palette Shuffle.",
      img: "/assets/about/packaging-flatlay.jpg",
      badge: "CREATIVE CANVAS",
      bullets: [
        "Direct inline canvas editing, Format Painter, multi-select Grouping & Tidy Up",
        "Magic `/` quick-actions command palette and single-key shortcuts (T, R, C, L)",
        "50-step Undo/Redo stack with drag-to-trash and layer ordering controls"
      ]
    },
    {
      num: "03",
      label: "10-Market Audit",
      title: "Catch statutory labeling errors in milliseconds, not after printing.",
      desc: "Our deterministic rule engine continuously checks mandatory declarations, minimum statutory font sizes by PDP area, bold allergen rules, nutrition panels, and country marks — with 1-Click Auto-Fix and exact legal citations.",
      img: "/assets/about/global-markets.jpg",
      badge: "REGULATORY ENGINE",
      bullets: [
        "Live compliance score (0–100) across India, US, EU, UK, CA, AU, JP, BR, SG & CN",
        "Automatic veg/non-veg symbols, Nutri-Grade badges, ALTO EM warnings & bilingual checks",
        "Optional AI Regulatory Copilot for rapid statutory rulebook Q&A"
      ]
    },
    {
      num: "04",
      label: "Press-Ready Export",
      title: "Hand your print vendor clean files with zero last-minute rework.",
      desc: "Soft-proof CMYK ink limits (TAC%), verify fold lines and safe-zone clearances, and export crisp 300–600 DPI PNG, JPG, press-ready PDF with bleed, portable .everly.json backups, and traceable JSON compliance scorecards.",
      img: "/assets/about/press-proof.jpg",
      badge: "PRE-FLIGHT & EXPORT",
      bullets: [
        "Live CMYK soft-proofing and peak Total Area Coverage (TAC%) diagnostics",
        "Custom export DPI override (72 to 600 DPI) directly inside the export dialog",
        "100% portable artwork — export or erase all local workspace data anytime"
      ]
    }
  ];

  const activeStep = WORKFLOW_STEPS[stepIdx];

  const AUDIENCES = [
    {
      tag: "FOR INDIE & CPG BRANDS",
      title: "Launch SKUs in days, not quarters.",
      desc: "Stop paying agency revision fees every time an ingredient weight or MRP shifts. Design beautiful shelves-first labels, verify compliance across export markets, and hand print-ready PDFs straight to your converter.",
      img: "/assets/about/retail-shelf.jpg",
      skuImg: "/assets/masala-chips.svg",
      skuLabel: "Aarav Masala Chips · FSSAI 100/100"
    },
    {
      tag: "FOR REGULATORY & QA TEAMS",
      title: "Verify every statutory detail in seconds.",
      desc: "Inspect exact millimeter font heights, mandatory nutrition fields, bilingual Canadian or EU allergen emphasis, and front-of-pack warning geometry with traceable rule citations instead of manual ruler checks.",
      img: "/assets/about/press-proof.jpg",
      skuImg: "/assets/oat-milk.svg",
      skuLabel: "SunValley Oat Milk · FDA 21 CFR 101"
    },
    {
      tag: "FOR PACKAGING AGENCIES",
      title: "One master artwork, ten global variants.",
      desc: "Maintain cohesive brand palettes, lock approved templates, localize copy and statutory marks per market, and deliver crisp high-resolution print proofs alongside audit-ready scorecards.",
      img: "/assets/about/packaging-flatlay.jpg",
      skuImg: "/assets/matcha-latte.svg",
      skuLabel: "Kuro Matcha Latte · Japan CAA"
    }
  ];

  const PRINCIPLES = [
    ["01", "Millimeter Truth Over Pixel Guesswork", "Physical food packaging is cut by steel dies and read at arm's length. Every coordinate, margin, and font rule in Everly Studio maps to calibrated millimeters."],
    ["02", "Deterministic Rules First, AI Second", "Statutory minimum heights, mandatory fields, and allergen rules are verified by transparent, testable JavaScript rulebooks — never left to probabilistic hallucinations."],
    ["03", "Honest Regulatory Boundaries", "We build rigorous pre-flight tools to catch errors early, and we state clearly that automated checks assist — never replace — qualified legal counsel before commercial printing."],
    ["04", "Zero-Bloat Vanilla Web Craft", "Engineered in pure HTML, CSS, JavaScript, and Konva.js with zero heavy framework bloat so panning, zooming, and auditing stay effortlessly responsive."],
    ["05", "Privacy & Portability by Default", "Your artwork stays yours. No ad trackers, signed local session envelopes, transparent subprocessor tables, and one-click JSON export or instant local erasure."],
    ["06", "Design Joy Meets Compliance Rigor", "Regulatory software doesn't have to look like a 2004 spreadsheet. We pair museum-grade editorial design ergonomics with serious production tooling."]
  ];

  const MILESTONES = [
    ["Phase 01", "Millimeter Canvas", "Calibrated Konva die-line studio with 3mm bleed, 4mm safe zones, rulers, guides, and inline text editing."],
    ["Phase 02", "10 Global Rulebooks", "Deterministic statutory engines for India FSSAI, US FDA, EU LMIV, UK FSA, Canada CFIA, Australia FSANZ, Japan CAA, Brazil ANVISA, Singapore SFA & China SAMR."],
    ["Phase 03", "Canva-Grade Visual Suite", "Curved text, 7 text effects, photo frames & filters, freehand auto-shape, Format Painter, custom resolutions up to 600 DPI, and Brand Palette Shuffle."],
    ["Phase 04", "Cloud Auth & Trust Center", "Real Firebase Google OAuth 2.0, Firestore server-enforced tiers, CSP security headers, and full GDPR/DPDP-aligned Privacy & Data Rights controls."]
  ];

  return `
    <div class="about-page">
      <!-- 1. Editorial Hero + Widescreen Studio Photography -->
      <section class="about-hero">
        <div class="pill-badge font-mono">ABOUT EVERLY STUDIO · PACKAGING CRAFT &amp; STATUTORY PRECISION</div>
        <h1>Where packaging craft meets <span class="font-editorial">regulatory</span> certainty.</h1>
        <p class="lead muted-text">
          Everly Studio was built to end the painful divide between creative packaging design and food-safety compliance — uniting a Canva-fast millimeter canvas with live statutory auditing across 10 global markets.
        </p>
        <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap;margin-top:6px;">
          <button type="button" class="btn btn-primary" data-about-launch="1">Launch Packaging Studio →</button>
          <button type="button" class="btn btn-outline" data-nav="jurisdictions">Explore 10 Jurisdictions</button>
          <button type="button" class="btn btn-outline" data-nav="pricing">View Licensing Plans</button>
        </div>

        <figure class="about-hero-frame">
          <img src="/assets/about/hero-studio.jpg" alt="Everly Studio packaging prototypes, millimeter steel ruler, color swatch fan deck, and paper die-line mockup on a dark matte design table" loading="eager" />
          <div class="about-hero-chips">
            <span class="about-chip font-mono">0.1mm Calibrated Canvas</span>
            <span class="about-chip font-mono">10 Global Rulebooks</span>
            <span class="about-chip font-mono">600 DPI Press-Ready</span>
            <span class="about-chip font-mono">Local-First Privacy</span>
          </div>
        </figure>
      </section>

      <!-- 2. Editorial Stats Strip -->
      <section class="about-stats-grid" aria-label="Platform capabilities at a glance">
        <div class="about-stat-card">
          <div class="about-stat-num font-mono">10</div>
          <div class="about-stat-label">Global Food Authorities</div>
          <div class="muted-text about-stat-sub">FSSAI, FDA, EU, UK, CFIA, FSANZ, CAA, ANVISA, SFA &amp; SAMR</div>
        </div>
        <div class="about-stat-card">
          <div class="about-stat-num font-mono">600<span style="font-size:1.1rem;"> DPI</span></div>
          <div class="about-stat-label">Press-Ready Pre-Flight</div>
          <div class="muted-text about-stat-sub">3mm bleed, 4mm safe zone &amp; live CMYK soft-proofing</div>
        </div>
        <div class="about-stat-card">
          <div class="about-stat-num font-mono">22+</div>
          <div class="about-stat-label">Packaging Typefaces</div>
          <div class="muted-text about-stat-sub">Curated retail fonts, 6 editorial pairings &amp; curved seals</div>
        </div>
        <div class="about-stat-card">
          <div class="about-stat-num font-mono">100%</div>
          <div class="about-stat-label">Pure Vanilla Web Stack</div>
          <div class="muted-text about-stat-sub">Instant browser rendering with full JSON data portability</div>
        </div>
      </section>

      <!-- 3. Story Split Chapters with Photography -->
      <section class="about-story-stack">
        <div class="about-split-row">
          <div class="about-split-media" data-about-lightbox="dieline" role="button" tabindex="0" aria-label="Inspect packaging die-line craft photograph">
            <img src="/assets/about/design-craft.jpg" alt="Packaging designer measuring a scored cream cardstock carton die-line with a brass millimeter ruler" loading="lazy" />
            <span class="about-zoom-hint font-mono">⤢ Inspect</span>
          </div>
          <div class="about-split-copy">
            <div class="font-mono about-eyebrow">CHAPTER 01 · WHY WE BUILT EVERLY</div>
            <h2>Packaging isn't a social post. Every <span class="font-editorial">millimeter</span> is law.</h2>
            <p class="muted-text">
              A single snack pouch or oat milk carton has to win a split-second glance on a crowded retail shelf — while simultaneously obeying strict statutory rules on net quantity height, allergen bolding, nutrition table formatting, and safe cut margins.
            </p>
            <p class="muted-text">
              Traditionally, founders designed in one app, emailed PDFs to regulatory consultants, waited two weeks for redlined spreadsheets, and sent everything back to a print shop. Everly Studio collapses that entire loop into one live millimeter canvas.
            </p>
            <div class="about-mini-metrics">
              <div><strong class="font-mono">cm² PDP</strong><span class="muted-text">Auto-computed principal display area</span></div>
              <div><strong class="font-mono">Live mm</strong><span class="muted-text">Physical ruler &amp; bleed calibration</span></div>
            </div>
          </div>
        </div>

        <div class="about-split-row reverse">
          <div class="about-split-copy">
            <div class="font-mono about-eyebrow">CHAPTER 02 · FROM SCREEN TO PRESS</div>
            <h2>Loupe-level proofing without leaving your <span class="font-editorial">browser</span>.</h2>
            <p class="muted-text">
              Screen RGB colors shift dramatically on uncoated kraft stock or glossy pouch laminates. Everly simulates CMYK ink limits in real time, flags heavy Total Area Coverage (TAC%) hotspots, and checks every panel before your files ever reach an offset or flexo cylinder.
            </p>
            <p class="muted-text">
              Whether you're exporting a single 300 DPI retail prototype or scaling an entire SKU line across ten export countries at 600 DPI, every dimension stays locked to factory tolerances.
            </p>
            <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:6px;">
              <button type="button" class="btn btn-outline btn-sm" data-nav="platform">See Technical Architecture →</button>
              <button type="button" class="btn btn-outline btn-sm" data-nav="security">Security &amp; Trust Center</button>
            </div>
          </div>
          <div class="about-split-media" data-about-lightbox="prepress" role="button" tabindex="0" aria-label="Inspect pre-press proofing loupe photograph">
            <img src="/assets/about/press-proof.jpg" alt="Brass printer's loupe magnifying cyan halftone dots on a CMYK press calibration sheet" loading="lazy" />
            <span class="about-zoom-hint font-mono">⤢ Inspect</span>
          </div>
        </div>
      </section>

      <!-- 4. Interactive "Inside the Studio Workflow" Showcase -->
      <section class="about-workflow-section">
        <div class="about-section-head">
          <div class="font-mono about-eyebrow">HOW IT WORKS · INTERACTIVE STUDIO TOUR</div>
          <h2>Four stages from blank die-line to <span class="font-editorial">shelf-ready</span> print.</h2>
          <p class="muted-text">Select any stage below to see how Everly Studio blends tactile creative tools with deterministic compliance verification.</p>
        </div>

        <div class="about-workflow-tabs" role="tablist" aria-label="Studio workflow stages">
          ${WORKFLOW_STEPS.map((st, idx) => `
            <button type="button" role="tab" aria-selected="${idx === stepIdx ? "true" : "false"}" class="about-wf-tab ${idx === stepIdx ? "active" : ""}" data-about-step="${idx}">
              <span class="font-mono about-wf-num">${st.num}</span>
              <span>${esc(st.label)}</span>
            </button>
          `).join("")}
        </div>

        <div class="about-workflow-stage">
          <div class="about-wf-media">
            <img src="${activeStep.img}" alt="${esc(activeStep.title)}" />
            <span class="about-wf-badge font-mono">${esc(activeStep.badge)}</span>
          </div>
          <div class="about-wf-body">
            <div class="font-mono muted-text" style="font-size:0.72rem;">STAGE ${activeStep.num} OF 04</div>
            <h3>${esc(activeStep.title)}</h3>
            <p class="muted-text" style="margin:0;line-height:1.6;">${esc(activeStep.desc)}</p>
            <ul class="about-wf-list">
              ${activeStep.bullets.map((b) => `<li><span class="pf-check">✓</span><span>${esc(b)}</span></li>`).join("")}
            </ul>
            <div style="margin-top:auto;padding-top:10px;">
              <button type="button" class="btn btn-primary btn-sm" data-about-launch="1">Try this in Studio →</button>
            </div>
          </div>
        </div>
      </section>

      <!-- 5. Visual Bento Photo Gallery with Filter & Lightbox -->
      <section class="about-gallery-section">
        <div class="about-gallery-head">
          <div>
            <div class="font-mono about-eyebrow">VISUAL ARCHIVE · STUDIO PHOTOGRAPHY</div>
            <h2 style="margin:6px 0 6px;">Craft, materials &amp; <span class="font-editorial">shelf</span> presence.</h2>
            <p class="muted-text" style="margin:0;">Click any photograph to inspect full-size with production notes.</p>
          </div>
          <div class="about-filter-row" role="group" aria-label="Filter gallery photos">
            ${[
              ["all", "All Photos (6)"],
              ["craft", "Studio Craft"],
              ["prepress", "Pre-Press"],
              ["markets", "Global Markets"],
              ["retail", "Retail Shelf"]
            ].map(([id, label]) => `
              <button type="button" class="pill-filter ${filter === id ? "active" : ""}" data-about-filter="${id}">${label}</button>
            `).join("")}
          </div>
        </div>

        <div class="about-bento-grid">
          ${visibleGallery.map((item) => `
            <article class="about-bento-card ${filter === "all" && item.span === "wide" ? "span-2" : ""}" data-about-lightbox="${item.id}" role="button" tabindex="0" aria-label="Inspect ${esc(item.title)}">
              <div class="about-bento-img-wrap">
                <img src="${item.src}" alt="${esc(item.title)}" loading="lazy" />
                <span class="about-bento-tag font-mono">${esc(item.catLabel)}</span>
                <span class="about-zoom-hint font-mono">⤢ View</span>
              </div>
              <div class="about-bento-meta">
                <h3>${esc(item.title)}</h3>
                <p class="muted-text">${esc(item.caption)}</p>
                <div class="font-mono about-bento-spec">${esc(item.meta)}</div>
              </div>
            </article>
          `).join("")}
        </div>
      </section>

      <!-- 6. Who We Build For (3 Visual Audience Cards + Live SKU Previews) -->
      <section class="about-audiences-section">
        <div class="about-section-head">
          <div class="font-mono about-eyebrow">WHO USES EVERLY STUDIO</div>
          <h2>Designed for makers, verified by <span class="font-editorial">regulators</span>.</h2>
        </div>
        <div class="about-audience-grid">
          ${AUDIENCES.map((a) => `
            <article class="about-audience-card">
              <div class="about-audience-photo">
                <img src="${a.img}" alt="${esc(a.title)}" loading="lazy" />
              </div>
              <div class="about-audience-body">
                <div class="font-mono about-eyebrow">${esc(a.tag)}</div>
                <h3>${esc(a.title)}</h3>
                <p class="muted-text">${esc(a.desc)}</p>
                <div class="about-sku-chip">
                  <img src="${a.skuImg}" alt="${esc(a.skuLabel)}" />
                  <span class="font-mono">${esc(a.skuLabel)}</span>
                </div>
              </div>
            </article>
          `).join("")}
        </div>
      </section>

      <!-- 7. Global 10-Market Showcase Banner -->
      <section class="about-markets-banner">
        <div class="about-markets-visual">
          <img src="/assets/about/global-markets.jpg" alt="Gallery plinth showcasing five international artisan food and beverage packages" loading="lazy" />
        </div>
        <div class="about-markets-content">
          <div class="font-mono about-eyebrow">10-JURISDICTION REGULATORY COVERAGE</div>
          <h2>Export across borders with <span class="font-editorial">confidence</span>.</h2>
          <p class="muted-text">
            Each market chip below loads live statutory rules, mandatory badges, and font-height calculators inside our Jurisdictions Explorer.
          </p>
          <div class="about-country-chips">
            ${COUNTRY_LIST.map((c) => `
              <button type="button" class="about-country-pill" data-nav="jurisdictions" title="Explore ${esc(c.name)} — ${esc(c.authority)}">
                <span class="font-mono about-cc-code">${esc(c.flagCode)}</span>
                <span><strong>${esc(c.name)}</strong> · ${esc(c.authority)}</span>
              </button>
            `).join("")}
          </div>
        </div>
      </section>

      <!-- 8. Engineering Principles & Manifesto -->
      <section class="about-principles-section">
        <div class="about-section-head">
          <div class="font-mono about-eyebrow">OUR CRAFT MANIFESTO</div>
          <h2>Six principles behind every <span class="font-editorial">line of code</span>.</h2>
        </div>
        <div class="about-principles-grid">
          ${PRINCIPLES.map(([num, title, body]) => `
            <article class="about-principle-card">
              <div class="font-mono about-principle-num">${num}</div>
              <h3>${esc(title)}</h3>
              <p class="muted-text">${esc(body)}</p>
            </article>
          `).join("")}
        </div>
      </section>

      <!-- 9. Platform Evolution Timeline -->
      <section class="about-timeline-section">
        <div class="about-section-head">
          <div class="font-mono about-eyebrow">PRODUCT EVOLUTION</div>
          <h2>Built iteratively for real <span class="font-editorial">production</span> teams.</h2>
        </div>
        <div class="about-timeline-grid">
          ${MILESTONES.map(([phase, heading, copy]) => `
            <div class="about-timeline-card">
              <span class="about-timeline-dot"></span>
              <div class="font-mono about-eyebrow">${esc(phase)}</div>
              <h3>${esc(heading)}</h3>
              <p class="muted-text">${esc(copy)}</p>
            </div>
          `).join("")}
        </div>
      </section>

      <!-- 10. Editorial Bottom CTA -->
      <section class="pricing-bottom-cta">
        <div>
          <h2 style="margin:0 0 6px;font-size:1.55rem;">Ready to craft your next compliant package?</h2>
          <p class="muted-text" style="margin:0;">Open the calibrated millimeter editor free in your browser — no installation required.</p>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          <button type="button" class="btn btn-primary" data-about-launch="1">Open Packaging Studio</button>
          <button type="button" class="btn btn-outline" data-nav="pricing">View Plans &amp; Pricing →</button>
        </div>
      </section>
    </div>
  `;
}

function renderSimplePage(title, subtitle, cards) {
  return `
    <div class="section-stack" style="gap:32px;">
      <div>
        <h1 style="font-size:clamp(2rem,4vw,3rem);margin:0 0 10px;">${title}</h1>
        <p class="lead muted-text">${subtitle}</p>
      </div>
      <div class="grid-2">
        ${cards.map(([h, b]) => `<div class="card"><h2 style="font-size:1.15rem;margin:0 0 8px;">${h}</h2><p class="muted-text" style="margin:0;">${b}</p></div>`).join("")}
      </div>
    </div>
  `;
}

function renderPrivacyPage(state) {
  const consent = state.cookieConsent || {};
  return `
    <div class="section-stack" style="gap:28px;">
      <div>
        <div class="font-mono muted-text" style="font-size:0.74rem;margin-bottom:6px;">POLICY VERSION 2026-12-01 · LOCAL-FIRST ARCHITECTURE</div>
        <h1 style="font-size:clamp(2rem,4vw,3rem);margin:0 0 10px;">Privacy Policy &amp; <span class="font-editorial">Data Rights</span></h1>
        <p class="lead muted-text">Transparent inventory of what Everly Studio stores, which third-party processors are used, and one-click controls to export or erase your data.</p>
      </div>

      <section class="card" style="display:flex;flex-direction:column;gap:14px;">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;">
          <div>
            <h2 style="margin:0 0 4px;font-size:1.15rem;">Your Data Rights (Access, Portability &amp; Erasure)</h2>
            <p class="muted-text" style="margin:0;font-size:0.82rem;">Export a machine-readable JSON copy of your workspace data, update cookie/storage choices, or erase all browser-stored designs and session records.</p>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            <button type="button" class="btn btn-primary btn-sm" id="btn-export-my-data">⬇ Export My Data (.json)</button>
            <button type="button" class="btn btn-outline btn-sm" id="btn-open-cookie-prefs">Cookie &amp; Storage Preferences</button>
            <button type="button" class="btn btn-danger-sm" id="btn-erase-local-data">🗑 Erase Local Data</button>
          </div>
        </div>
        <div class="font-mono muted-text" style="font-size:0.72rem;">
          Current consent status: <strong>${esc(consent.status || "undecided")}</strong>${consent.updatedAt ? ` · Updated ${esc(consent.updatedAt)}` : ""}
        </div>
      </section>

      <section class="card" style="display:flex;flex-direction:column;gap:12px;">
        <h2 style="margin:0;font-size:1.15rem;">Data Inventory &amp; Retention</h2>
        <div class="legal-table-wrap">
          <table class="legal-table">
            <thead>
              <tr><th>Data Category</th><th>Storage Location</th><th>Purpose</th><th>Deletion Path</th></tr>
            </thead>
            <tbody>
              <tr><td>Account identity (UID, email, display name, plan tier)</td><td>Firebase Auth &amp; Firestore (<code>users/{uid}</code>)</td><td>Authentication &amp; workspace access control</td><td>Sign out locally; request cloud deletion via support/Firebase console</td></tr>
              <tr><td>Packaging die-lines &amp; uploaded artwork</td><td>Browser <code>localStorage</code> only</td><td>Client-side visual editing &amp; export</td><td>Instant erasure via <strong>Erase Local Data</strong> above</td></tr>
              <tr><td>Consent &amp; theme preferences</td><td>Browser <code>localStorage</code></td><td>Remember accessibility, theme, and privacy choices</td><td>Instant erasure via <strong>Erase Local Data</strong></td></tr>
              <tr><td>Optional AI regulatory questions</td><td>Sent only when you click Ask AI (<code>/api/ai/audit-packaging</code>)</td><td>Informational rulebook Q&amp;A</td><td>Not stored by Everly Studio; subject to configured AI router terms</td></tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="card" style="display:flex;flex-direction:column;gap:12px;">
        <h2 style="margin:0;font-size:1.15rem;">Subprocessors &amp; Third-Party Services</h2>
        <div class="legal-table-wrap">
          <table class="legal-table">
            <thead>
              <tr><th>Vendor / Service</th><th>Role</th><th>Data Shared</th></tr>
            </thead>
            <tbody>
              <tr><td>Google Firebase (Auth &amp; Firestore)</td><td>Identity provider &amp; user profile store</td><td>Auth tokens, UID, email, display name, organization, plan tier</td></tr>
              <tr><td>Google Fonts</td><td>Web typography delivery</td><td>Standard HTTP font requests (IP/User-Agent)</td></tr>
              <tr><td>unpkg CDN</td><td>Client libraries (Konva.js, pdf-lib)</td><td>Standard HTTP static script requests</td></tr>
              <tr><td>Vercel (when hosted)</td><td>Static hosting &amp; serverless API execution</td><td>HTTP request logs and optional AI proxy requests</td></tr>
            </tbody>
          </table>
        </div>
        <p class="muted-text" style="margin:0;font-size:0.78rem;">
          <strong>Important Notice:</strong> This policy reflects Everly Studio's actual technical implementation. Legal requirements vary by jurisdiction (GDPR, UK GDPR, CCPA/CPRA, India DPDP Act, LGPD, PDPA); consult qualified legal counsel before operating in regulated production environments.
        </p>
      </section>
    </div>
  `;
}

function renderTermsPage(state) {
  const accepted = state.legalAcceptance;
  return `
    <div class="section-stack" style="gap:28px;">
      <div>
        <div class="font-mono muted-text" style="font-size:0.74rem;margin-bottom:6px;">TERMS VERSION 2026-12-01</div>
        <h1 style="font-size:clamp(2rem,4vw,3rem);margin:0 0 10px;">Terms &amp; <span class="font-editorial">Conditions</span></h1>
        <p class="lead muted-text">Clear terms governing workspace use, artwork ownership, and regulatory audit disclaimers.</p>
      </div>
      ${accepted ? `<div class="card" style="border-color:var(--emerald);padding:14px;font-size:0.8rem;">✓ Terms version <code>${esc(accepted.acceptedTermsVersion)}</code> accepted on <span class="font-mono">${esc(accepted.acceptedAt)}</span>.</div>` : ""}
      <div class="grid-2">
        <div class="card">
          <h2 style="font-size:1.1rem;margin:0 0 8px;">1. Regulatory Disclaimer (Not Legal Advice)</h2>
          <p class="muted-text" style="margin:0;">Everly Studio's 10-jurisdiction rule engine, Auto-Fix actions, and optional AI copilot provide informational technical checks only. They do not constitute legal advice, government pre-approval, or statutory certification. You remain solely responsible for final legal and regulatory sign-off with qualified counsel before printing or distributing packaging.</p>
        </div>
        <div class="card">
          <h2 style="font-size:1.1rem;margin:0 0 8px;">2. Artwork &amp; Intellectual Property</h2>
          <p class="muted-text" style="margin:0;">You retain full ownership of all product artwork, logos, nutrition values, and packaging designs you create or upload. You must ensure you hold rights to all uploaded images and trademarks.</p>
        </div>
        <div class="card">
          <h2 style="font-size:1.1rem;margin:0 0 8px;">3. Account &amp; Acceptable Use</h2>
          <p class="muted-text" style="margin:0;">You agree not to attempt unauthorized access, abuse API endpoints, bypass Firebase security rules, upload malicious payloads, or misrepresent automated audit reports as official government endorsements.</p>
        </div>
        <div class="card">
          <h2 style="font-size:1.1rem;margin:0 0 8px;">4. Open-Source &amp; Trademarks</h2>
          <p class="muted-text" style="margin:0;">Regulatory authority names and statutory marks (FSSAI, FDA, EU LMIV, CFIA, CAA, ANVISA, FSANZ, UK FSA, SFA, SAMR) belong to their respective bodies. Client libraries (Konva.js, pdf-lib) are governed by their open-source licenses.</p>
        </div>
      </div>
    </div>
  `;
}

function renderCookiesPage(state) {
  const c = state.cookieConsent || {};
  return `
    <div class="section-stack" style="gap:28px;">
      <div>
        <h1 style="font-size:clamp(2rem,4vw,3rem);margin:0 0 10px;">Cookie &amp; <span class="font-editorial">Local Storage</span> Notice</h1>
        <p class="lead muted-text">Everly Studio does not run third-party ad trackers or cross-site marketing pixels. Every storage key used is listed below.</p>
      </div>
      <div class="card" style="display:flex;flex-direction:column;gap:14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
          <div>
            <strong>Current Preference:</strong> <span class="font-mono">${esc(c.status || "undecided")}</span>
            <div class="muted-text" style="font-size:0.78rem;">Essential storage: Always active · Extended session persistence: ${c.sessionPersistence ? "On" : "Off"} · Calibration telemetry: ${c.calibrationTelemetry ? "On" : "Off"}</div>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="btn-open-cookie-prefs">Change Preferences</button>
        </div>
        <div class="legal-table-wrap">
          <table class="legal-table">
            <thead><tr><th>Storage Key</th><th>Category</th><th>Purpose</th></tr></thead>
            <tbody>
              <tr><td><code>everly_vanilla_projects_v1</code></td><td>Essential</td><td>Saves your packaging die-line layouts locally in your browser</td></tr>
              <tr><td><code>everly_vanilla_uploads_v1</code></td><td>Essential</td><td>Stores validated images you upload to the editor</td></tr>
              <tr><td><code>everly_vanilla_user_v2_signed</code></td><td>Essential</td><td>Integrity-signed UX session envelope (paired with Firebase Auth)</td></tr>
              <tr><td><code>everly_studio_theme_v1</code></td><td>Essential</td><td>Remembers light or dark mode preference</td></tr>
              <tr><td><code>everly_studio_consent_v1</code></td><td>Essential</td><td>Records your privacy consent version and timestamp</td></tr>
              <tr><td>Firebase Auth IndexedDB</td><td>Essential (Auth)</td><td>Maintains authenticated Google / Email Firebase session</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

function renderSecurityPage() {
  return `
    <div class="section-stack" style="gap:28px;">
      <div>
        <div class="font-mono muted-text" style="font-size:0.74rem;margin-bottom:6px;">SECURITY DISCLOSURE · /.WELL-KNOWN/SECURITY.TXT</div>
        <h1 style="font-size:clamp(2rem,4vw,3rem);margin:0 0 10px;">Security &amp; <span class="font-editorial">Trust</span></h1>
        <p class="lead muted-text">Engineering security controls implemented in Everly Studio and how to report vulnerabilities responsibly.</p>
      </div>
      <div class="grid-2">
        <div class="card">
          <h2 style="font-size:1.1rem;margin:0 0 8px;">Application &amp; Upload Controls</h2>
          <p class="muted-text" style="margin:0;">Contextual HTML &amp; SVG/XML escaping, raster-only image upload allowlisting (PNG, JPEG, WebP up to 5 MB with base64 validation), and prototype-pollution blocking on imported project JSON files.</p>
        </div>
        <div class="card">
          <h2 style="font-size:1.1rem;margin:0 0 8px;">Authentication &amp; Database Rules</h2>
          <p class="muted-text" style="margin:0;">Firebase Auth (Google OAuth 2.0 &amp; Email/Password) with deny-by-default Firestore rules enforcing UID ownership, strict field allowlists, and verified-email write checks. Non-enumerating auth error handling.</p>
        </div>
        <div class="card">
          <h2 style="font-size:1.1rem;margin:0 0 8px;">API &amp; HTTP Header Hardening</h2>
          <p class="muted-text" style="margin:0;">Strict Content Security Policy, HSTS, X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy, per-IP AI endpoint rate limiting, HTTPS-only SSRF guards, prompt-injection stripping, and fail-closed timing-safe cron authentication.</p>
        </div>
        <div class="card">
          <h2 style="font-size:1.1rem;margin:0 0 8px;">Responsible Disclosure</h2>
          <p class="muted-text" style="margin:0;">Found a security issue? Report it to <code>security@everly.studio</code> (see <a href="/.well-known/security.txt" style="color:var(--text);">/.well-known/security.txt</a>). Everly Studio makes no unverified certification claims (such as SOC 2 or ISO 27001).</p>
        </div>
      </div>
    </div>
  `;
}

function renderCookieBannerAndModal(state) {
  const showBanner = shouldDisplayCookieBanner(state.cookieConsent?.status || "undecided", state.cookieBannerDismissed);
  const c = state.cookieConsent || {};
  let html = "";

  if (showBanner && !state.cookieModalOpen) {
    html += `
      <aside class="cookie-banner" role="region" aria-label="Privacy and storage consent">
        <div class="cookie-banner-copy">
          <strong>Privacy &amp; Browser Storage</strong>
          <p class="muted-text" style="margin:4px 0 0;font-size:0.78rem;">
            We use essential browser storage for your packaging designs and Firebase sign-in. Optional preferences are off by default. Read our <button type="button" class="inline-legal-link" data-nav="cookies">Cookie Notice</button> &amp; <button type="button" class="inline-legal-link" data-nav="privacy">Privacy Policy</button>.
          </p>
        </div>
        <div class="cookie-banner-actions">
          <button type="button" class="btn btn-outline btn-sm" id="btn-cookie-essential">Essential Only</button>
          <button type="button" class="btn btn-outline btn-sm" id="btn-cookie-customize">Customize</button>
          <button type="button" class="btn btn-outline btn-sm" id="btn-cookie-allow">Allow All</button>
        </div>
      </aside>
    `;
  }

  if (state.cookieModalOpen) {
    html += `
      <div class="modal-backdrop" id="cookie-modal-backdrop">
        <div class="modal-panel" role="dialog" aria-modal="true" aria-label="Cookie and storage preferences">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <h2 style="margin:0;font-size:1.15rem;">Cookie &amp; Storage Preferences</h2>
            <button type="button" class="btn btn-outline btn-sm" id="btn-close-cookie-modal">✕</button>
          </div>
          <p class="muted-text" style="margin:0;font-size:0.82rem;">Optional categories are off unless you explicitly enable them.</p>
          <div style="display:flex;flex-direction:column;gap:10px;">
            <label class="card" style="padding:12px;display:flex;justify-content:space-between;align-items:center;gap:10px;">
              <div>
                <div style="font-weight:700;font-size:0.85rem;">Essential Storage &amp; Auth</div>
                <div class="muted-text" style="font-size:0.74rem;">Required for local projects, theme, consent record, and Firebase Auth.</div>
              </div>
              <input type="checkbox" checked disabled />
            </label>
            <label class="card" style="padding:12px;display:flex;justify-content:space-between;align-items:center;gap:10px;cursor:pointer;">
              <div>
                <div style="font-weight:700;font-size:0.85rem;">Extended Session Persistence</div>
                <div class="muted-text" style="font-size:0.74rem;">Remember workspace panel and zoom preferences across browser restarts.</div>
              </div>
              <input type="checkbox" id="chk-pref-session" ${c.sessionPersistence ? "checked" : ""} />
            </label>
            <label class="card" style="padding:12px;display:flex;justify-content:space-between;align-items:center;gap:10px;cursor:pointer;">
              <div>
                <div style="font-weight:700;font-size:0.85rem;">Local Calibration Diagnostics</div>
                <div class="muted-text" style="font-size:0.74rem;">Optional local print/DPI diagnostic hints (never sent to ad networks).</div>
              </div>
              <input type="checkbox" id="chk-pref-telemetry" ${c.calibrationTelemetry ? "checked" : ""} />
            </label>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-outline btn-sm" id="btn-modal-essential">Essential Only</button>
            <button type="button" class="btn btn-primary btn-sm" id="btn-modal-save-prefs">Save Preferences</button>
          </div>
        </div>
      </div>
    `;
  }

  return html;
}

function renderFooter(state) {
  const logoSrc = state.theme === "dark" ? "/assets/logo-dark.png" : "/assets/logo-light.png";
  return `
    <footer class="site-footer">
      <div class="footer-inner">
        <div class="grid-4" style="gap:24px;">
          <div style="display:flex;flex-direction:column;gap:10px;align-items:flex-start;">
            <img src="${logoSrc}" alt="Everly Studio" style="height:28px;width:auto;object-fit:contain;display:block;" />
            <p class="muted-text" style="margin:0;font-size:0.8rem;">
              Physical Millimeter Packaging &amp; 10-Jurisdiction Regulatory Compliance Workspace.
            </p>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;align-items:flex-start;">
            <div class="font-mono" style="font-size:0.72rem;font-weight:700;text-transform:uppercase;">Platform</div>
            <button type="button" class="nav-link" data-nav="home">Home</button>
            <button type="button" class="nav-link" data-nav="jurisdictions">10 Jurisdictions</button>
            <button type="button" class="nav-link" data-nav="platform">Platform Architecture</button>
            <button type="button" class="nav-link" data-nav="pricing">Plans &amp; Licensing</button>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;align-items:flex-start;">
            <div class="font-mono" style="font-size:0.72rem;font-weight:700;text-transform:uppercase;">Trust &amp; Access</div>
            <button type="button" class="nav-link" data-nav="about">About Everly Studio</button>
            <button type="button" class="nav-link" data-nav="login">Google Sign-In / Account</button>
            <button type="button" class="nav-link" data-nav="security">Security Policy</button>
            <button type="button" class="nav-link" id="btn-footer-cookies">Cookie Preferences</button>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;align-items:flex-start;">
            <div class="font-mono" style="font-size:0.72rem;font-weight:700;text-transform:uppercase;">Legal &amp; Sitemap</div>
            <button type="button" class="nav-link" data-nav="privacy">Privacy Policy &amp; Data Rights</button>
            <button type="button" class="nav-link" data-nav="terms">Terms &amp; Conditions</button>
            <button type="button" class="nav-link" data-nav="cookies">Cookie &amp; Storage Notice</button>
            <button type="button" class="nav-link" data-nav="sitemap">HTML Sitemap</button>
            <a href="/sitemap.xml" class="nav-link" style="text-decoration:none;">XML Sitemap</a>
          </div>
        </div>
        <div class="muted-text" style="font-size:0.72rem;border-top:1px solid var(--border-subtle);padding-top:16px;">
          Informational compliance software only — not legal advice. All regulatory authority names and government certification marks (FSSAI, U.S. FDA, EU LMIV, Health Canada CFIA, Japan CAA, Brazil ANVISA, FSANZ, UK FSA, Singapore SFA, China SAMR) belong to their respective regulatory bodies and are used for demonstration and compliance verification.
        </div>
      </div>
    </footer>
  `;
}

export function renderLauncher(root) {
  const state = store.state;
  let pageHtml = "";

  if (state.activePage === "home") pageHtml = renderHomePage(state);
  else if (state.activePage === "jurisdictions") pageHtml = renderJurisdictionsPage(state);
  else if (state.activePage === "login") pageHtml = renderLoginPage(state);
  else if (state.activePage === "platform") {
    pageHtml = `
      <div class="section-stack" style="gap:32px;">
        <div>
          <div class="pill-badge font-mono" style="margin-bottom:10px;">HYBRID ARCHITECTURE · REACT 18 + VANILLA JS + KONVA + FIREBASE</div>
          <h1 style="font-size:clamp(2rem,4vw,3rem);margin:0 0 10px;">Platform <span class='font-editorial'>Architecture</span></h1>
          <p class="lead muted-text">Combines interactive React 18 UI islands with a millimeter-calibrated Konva.js canvas, deterministic 10-country rulebooks, and Firebase Auth for zero-friction deployment.</p>
        </div>
        <div id="react-architecture-root" class="react-island-host"></div>
        <div class="grid-2">
          <div class="card"><h2 style="font-size:1.15rem;margin:0 0 8px;">1. React 18 Interactive UI Islands</h2><p class="muted-text" style="margin:0;">Real React 18 functional components (useState, useMemo, useEffect, createRoot) power the live Compliance Simulator and Architecture Stack Explorer with zero unsafe-eval.</p></div>
          <div class="card"><h2 style="font-size:1.15rem;margin:0 0 8px;">2. Canva-Style Millimeter Canvas</h2><p class="muted-text" style="margin:0;">Calibrated 2D Konva stage with 3mm outer bleed, 4mm safe zone, direct on-canvas text editing, layers, drag-and-drop, rulers, and smart snapping.</p></div>
          <div class="card"><h2 style="font-size:1.15rem;margin:0 0 8px;">3. Deterministic 10-Country Engine</h2><p class="muted-text" style="margin:0;">Instant client-side auditing across 10 jurisdictions with 1-Click Auto-Fix, statutory minimum type floors, and exact legal citations.</p></div>
          <div class="card"><h2 style="font-size:1.15rem;margin:0 0 8px;">4. Firebase Auth &amp; 600 DPI Export</h2><p class="muted-text" style="margin:0;">Real Google OAuth 2.0 via Firebase Auth, server-enforced Firestore profiles, high-resolution PNG/JPG/PDF print exports, and compliance scorecards.</p></div>
        </div>
      </div>
    `;
  } else if (state.activePage === "pricing") {
    pageHtml = renderPricingPage(state);
  } else if (state.activePage === "about") {
    pageHtml = renderAboutPage(state);
  } else if (state.activePage === "sitemap") {
    pageHtml = renderSimplePage("Site <span class='font-editorial'>Map</span>", "Public pages and workspace entry points.", SITE_PAGES.map((p) => [p.label, `Navigate to ${p.label} view inside Everly Studio.`]));
  } else if (state.activePage === "terms") {
    pageHtml = renderTermsPage(state);
  } else if (state.activePage === "privacy") {
    pageHtml = renderPrivacyPage(state);
  } else if (state.activePage === "cookies") {
    pageHtml = renderCookiesPage(state);
  } else if (state.activePage === "security") {
    pageHtml = renderSecurityPage();
  }

  unmountReactIslands();
  root.innerHTML = `
    ${renderHeader(state)}
    <main id="main-content" class="page-container">${pageHtml}</main>
    ${renderFooter(state)}
    ${renderCookieBannerAndModal(state)}
  `;

  mountReactIslands(root, {
    initialCountry: state.homePreviewCountry || "IN_FSSAI",
    onCreateFromLab: (spec) => {
      store.createNewProject(spec.title, spec.country);
      const active = store.getActiveProject();
      if (active) {
        store.resizeActiveDocument({
          widthMm: spec.widthMm,
          heightMm: spec.heightMm,
          dpi: spec.dpi,
          displayUnit: "mm",
          scaleArtwork: true
        });
        store.mutateActiveProject((d) => {
          d.isVegetarian = Boolean(spec.isVegetarian);
          d.isBeverage = Boolean(spec.isBeverage);
        }, false);
      }
    }
  });

  // Wire navigation & filters
  root.querySelectorAll("[data-nav]").forEach((btn) => {
    btn.addEventListener("click", () => store.navigateToPage(btn.dataset.nav));
  });
  root.querySelectorAll("[data-home-cat]").forEach((btn) => {
    btn.addEventListener("click", () => store.setState({ homeCategory: btn.dataset.homeCat }));
  });
  root.querySelectorAll("[data-preview-country]").forEach((btn) => {
    btn.addEventListener("click", () => store.setState({ homePreviewCountry: btn.dataset.previewCountry }));
  });
  root.querySelectorAll("[data-open-project]").forEach((btn) => {
    btn.addEventListener("click", () => store.openProject(btn.dataset.openProject));
  });
  root.querySelectorAll("[data-delete-project]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      store.deleteProject(btn.dataset.deleteProject);
    });
  });
  root.querySelectorAll("[data-region]").forEach((btn) => {
    btn.addEventListener("click", () => store.setState({ regionFilter: btn.dataset.region }));
  });
  root.querySelectorAll("[data-auth-mode]").forEach((btn) => {
    btn.addEventListener("click", () => store.setState({ authMode: btn.dataset.authMode, authError: null }));
  });

  // About page interactive gallery filter, workflow switcher, launcher CTA & photo lightbox
  root.querySelectorAll("[data-about-filter]").forEach((btn) => {
    btn.addEventListener("click", () => store.setState({ aboutGalleryFilter: btn.dataset.aboutFilter }));
  });
  root.querySelectorAll("[data-about-step]").forEach((btn) => {
    btn.addEventListener("click", () => store.setState({ aboutWorkflowStep: Number(btn.dataset.aboutStep) || 0 }));
  });
  root.querySelectorAll("[data-about-launch]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (state.userProfile) {
        const first = state.projects[0];
        if (first) store.openProject(first.id);
        else store.createNewProject();
      } else {
        store.navigateToPage("login");
      }
    });
  });

  const LIGHTBOX_CATALOG = {
    flatlay: { src: "/assets/about/packaging-flatlay.jpg", tag: "STUDIO CRAFT", title: "Tactile Material Systems", desc: "Curated CPG packaging on dark basalt stone — terracotta snack pouch, sage Japanese matcha tin, cream oat carton, amber bottle, and uncoated kraft samples.", spec: "3mm Bleed · 4mm Safe Zone · CMYK Ready" },
    prepress: { src: "/assets/about/press-proof.jpg", tag: "PRE-PRESS PROOFING", title: "Loupe-Grade Pre-Flight", desc: "Brass printer's loupe inspecting halftone dot density, CMYK color bars, and hairline crop registration before commercial printing.", spec: "Up to 600 DPI · Total Area Coverage Check" },
    dieline: { src: "/assets/about/design-craft.jpg", tag: "MILLIMETER PRECISION", title: "Measured in Millimeters", desc: "Physical carton die-line scoring measured with a brass millimeter ruler on a calibrated studio cutting mat.", spec: "mm / cm / in / px · Live Rulers & Guides" },
    shelf: { src: "/assets/about/retail-shelf.jpg", tag: "RETAIL SHELF IMPACT", title: "Built to Win the Aisle", desc: "Modern specialty grocery shelf lined with cohesive minimalist artisan food boxes, craft beverage cans, glass jars, and snack pouches.", spec: "22 Packaging Fonts · 6 Curated Pairings" },
    markets: { src: "/assets/about/global-markets.jpg", tag: "10 GLOBAL MARKETS", title: "One Label, Ten Jurisdictions", desc: "Architectural gallery lineup spanning saffron spice cartons, Nordic oat milk, Japanese matcha tins, terracotta cacao sleeves, and cold-brew bottles.", spec: "10 Deterministic Statutory Rulebooks" },
    studio: { src: "/assets/about/hero-studio.jpg", tag: "WORKSPACE ETHOS", title: "The Calibrated Packaging Desk", desc: "Minimalist studio desk pairing physical packaging prototypes with millimeter rulers, color swatch decks, and structural die-line drawings.", spec: "Zero-Bloat Vanilla JS · Offline-Ready" }
  };

  const openAboutLightbox = (id) => {
    const item = LIGHTBOX_CATALOG[id];
    const modalRoot = document.getElementById("modal-root");
    if (!item || !modalRoot) return;
    modalRoot.innerHTML = `
      <div class="modal-backdrop" id="about-lightbox-backdrop">
        <div class="modal-panel about-lightbox-panel" role="dialog" aria-modal="true" aria-label="${esc(item.title)}">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;">
            <div>
              <div class="font-mono muted-text" style="font-size:0.68rem;">${esc(item.tag)}</div>
              <h2 style="margin:2px 0 0;font-size:1.15rem;">${esc(item.title)}</h2>
            </div>
            <button type="button" class="btn btn-outline btn-sm" id="close-about-lightbox" aria-label="Close photo preview">✕</button>
          </div>
          <div class="about-lightbox-img-wrap">
            <img src="${item.src}" alt="${esc(item.title)}" />
          </div>
          <p class="muted-text" style="margin:0;font-size:0.86rem;line-height:1.55;">${esc(item.desc)}</p>
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;border-top:1px solid var(--border-subtle);padding-top:12px;">
            <span class="font-mono muted-text" style="font-size:0.74rem;">${esc(item.spec)}</span>
            <button type="button" class="btn btn-primary btn-sm" id="close-about-lightbox-2">Done</button>
          </div>
        </div>
      </div>
    `;
    const close = () => {
      modalRoot.innerHTML = "";
      window.removeEventListener("keydown", onKey);
    };
    const onKey = (e) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    modalRoot.querySelector("#close-about-lightbox")?.addEventListener("click", close);
    modalRoot.querySelector("#close-about-lightbox-2")?.addEventListener("click", close);
    modalRoot.querySelector("#about-lightbox-backdrop")?.addEventListener("click", (e) => {
      if (e.target.id === "about-lightbox-backdrop") close();
    });
  };

  root.querySelectorAll("[data-about-lightbox]").forEach((el) => {
    el.addEventListener("click", () => openAboutLightbox(el.dataset.aboutLightbox));
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openAboutLightbox(el.dataset.aboutLightbox);
      }
    });
  });

  // Pricing page interactive controls
  root.querySelectorAll("[data-pricing-billing]").forEach((btn) => {
    btn.addEventListener("click", () => store.setState({ pricingBilling: btn.dataset.pricingBilling }));
  });
  root.querySelectorAll("[data-pricing-currency]").forEach((btn) => {
    btn.addEventListener("click", () => store.setState({ pricingCurrency: btn.dataset.pricingCurrency }));
  });
  const seatsSlider = root.querySelector("#pricing-seats-slider");
  if (seatsSlider) {
    const syncSeatsDom = (val) => {
      const sym = seatsSlider.dataset.sym || "$";
      const unit = Number(seatsSlider.dataset.unit) || 39;
      const billingMode = seatsSlider.dataset.billing || "annual";
      const savings = seatsSlider.dataset.savings || "20";
      const formattedTotal = (unit * val).toLocaleString("en-US");
      const formattedUnit = unit.toLocaleString("en-US");
      const lbl = root.querySelector("#pricing-seats-label");
      const tot = root.querySelector("#pricing-seats-total");
      const amt = root.querySelector("#pricing-pro-amount");
      const cad = root.querySelector("#pricing-pro-cadence");
      if (lbl) lbl.innerHTML = `<strong>${val}</strong> ${val === 1 ? "seat" : "seats"}`;
      if (tot) tot.textContent = `${sym}${formattedTotal}/mo`;
      if (amt) amt.textContent = `${sym}${formattedTotal}`;
      if (cad) {
        const suffix = billingMode === "annual" ? `Billed annually (save ${savings}%)` : "Billed monthly · Cancel anytime";
        cad.textContent = val > 1 ? `${sym}${formattedUnit}/seat × ${val} seats · ${suffix}` : suffix;
      }
    };
    seatsSlider.addEventListener("input", (e) => {
      const val = Math.max(1, Math.min(25, Number(e.target.value) || 1));
      store.state.pricingSeats = val;
      syncSeatsDom(val);
    });
    seatsSlider.addEventListener("change", (e) => {
      const val = Math.max(1, Math.min(25, Number(e.target.value) || 1));
      store.setState({ pricingSeats: val });
    });
  }
  root.querySelectorAll("[data-faq-idx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.faqIdx);
      store.setState({ pricingOpenFaq: state.pricingOpenFaq === idx ? -1 : idx });
    });
  });
  root.querySelectorAll("[data-pricing-action]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tier = btn.dataset.pricingAction;
      if (tier === "free") {
        if (state.userProfile) {
          const first = state.projects[0];
          if (first) store.openProject(first.id);
          else store.createNewProject();
        } else {
          store.navigateToPage("login");
        }
        return;
      }
      if (state.userProfile && state.userProfile.planTier === tier) {
        const first = state.projects[0];
        if (first) store.openProject(first.id);
        else store.createNewProject();
        return;
      }
      const modalRoot = document.getElementById("modal-root");
      if (!modalRoot) return;
      const label = tier === "enterprise" ? "Enterprise & Government Licensing" : "Brand Pro Upgrade";
      modalRoot.innerHTML = `
        <div class="modal-backdrop" id="plan-modal-backdrop">
          <div class="modal-panel" role="dialog" aria-modal="true" aria-label="${esc(label)}">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <h2 style="margin:0;font-size:1.15rem;">${esc(label)}</h2>
              <button type="button" class="btn btn-outline btn-sm" id="close-plan-modal">✕</button>
            </div>
            <p class="muted-text" style="margin:0;font-size:0.84rem;">
              Plan upgrades are provisioned directly on your verified Firebase account (<code>users/{uid}</code>) so access stays server-enforced.
            </p>
            <div class="card" style="background:var(--bg);padding:14px;font-size:0.8rem;display:flex;flex-direction:column;gap:6px;">
              <div><strong>Selected tier:</strong> <span class="font-mono">${esc(tier.toUpperCase())}</span></div>
              <div><strong>Account:</strong> <span class="font-mono">${esc(state.userProfile?.email || "Sign in with Google first")}</span></div>
              <div><strong>Billing cycle:</strong> <span class="font-mono">${esc(state.pricingBilling || "annual")}</span></div>
            </div>
            <div style="display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;">
              ${!state.userProfile ? `<button type="button" class="btn btn-primary btn-sm" id="plan-modal-signin">Sign in with Google</button>` : ""}
              <a href="mailto:sales@everly.studio?subject=${encodeURIComponent(`Everly Studio ${label}`)}" class="btn btn-primary btn-sm" style="text-decoration:none;">Email Licensing Desk</a>
              <button type="button" class="btn btn-outline btn-sm" id="close-plan-modal-2">Close</button>
            </div>
          </div>
        </div>
      `;
      const closeModal = () => { modalRoot.innerHTML = ""; };
      modalRoot.querySelector("#close-plan-modal")?.addEventListener("click", closeModal);
      modalRoot.querySelector("#close-plan-modal-2")?.addEventListener("click", closeModal);
      modalRoot.querySelector("#plan-modal-backdrop")?.addEventListener("click", (e) => {
        if (e.target.id === "plan-modal-backdrop") closeModal();
      });
      modalRoot.querySelector("#plan-modal-signin")?.addEventListener("click", () => {
        closeModal();
        store.navigateToPage("login");
      });
    });
  });

  root.querySelector("#btn-theme-toggle")?.addEventListener("click", () => store.toggleTheme());
  root.querySelector("#btn-new-dieline")?.addEventListener("click", () => store.createNewProject());
  root.querySelector("#hero-start-btn")?.addEventListener("click", () => store.createNewProject());
  root.querySelector("#btn-signout")?.addEventListener("click", () => void store.signOutUser());
  root.querySelector("#btn-login-signout")?.addEventListener("click", () => void store.signOutUser());
  root.querySelector("#btn-open-workspace")?.addEventListener("click", () => {
    const first = state.projects[0];
    if (first) store.openProject(first.id);
    else store.createNewProject();
  });

  const carousel = root.querySelector("#tpl-carousel");
  root.querySelector("#tpl-prev")?.addEventListener("click", () => carousel?.scrollBy({ left: -320, behavior: "smooth" }));
  root.querySelector("#tpl-next")?.addEventListener("click", () => carousel?.scrollBy({ left: 320, behavior: "smooth" }));

  root.querySelector("#calc-w")?.addEventListener("input", (e) => store.setState({ calcWidthMm: Math.max(20, Number(e.target.value) || 140) }));
  root.querySelector("#calc-h")?.addEventListener("input", (e) => store.setState({ calcHeightMm: Math.max(20, Number(e.target.value) || 190) }));
  root.querySelector("#jur-search")?.addEventListener("input", (e) => store.setState({ jurisdictionQuery: e.target.value }));

  // Real Firebase Google Sign-In & Email/Password Auth handlers
  root.querySelector("#btn-google-signin")?.addEventListener("click", () => {
    void store.signInWithGoogle();
  });

  root.querySelector("#btn-guest-preview")?.addEventListener("click", () => {
    store.completeSignIn({
      uid: "offline_preview",
      displayName: "Local Designer",
      email: "local@everly.studio",
      organization: "Local Workspace",
      planTier: "free",
      prepaymentStatus: "none",
      authProvider: "local_offline"
    });
  });

  root.querySelector("#auth-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const email = root.querySelector("#auth-email")?.value.trim();
    const pass = root.querySelector("#auth-pass")?.value || "";
    const name = root.querySelector("#auth-name")?.value.trim();
    const org = root.querySelector("#auth-org")?.value.trim();
    if (!email || !email.includes("@")) {
      store.setState({ authError: "Please enter a valid email address." });
      return;
    }
    if (pass.length < 6) {
      store.setState({ authError: "Password must be at least 6 characters." });
      return;
    }
    if (state.authMode === "register") {
      const accepted = root.querySelector("#auth-accept-legal")?.checked;
      if (!accepted) {
        store.setState({ authError: "Please accept the Terms & Conditions and Privacy Policy to create an account." });
        return;
      }
      store.recordLegalAcceptance(email);
      void store.registerWithEmail({ email, password: pass, displayName: name, organization: org });
    } else {
      void store.signInWithEmail(email, pass);
    }
  });

  // Legal, Privacy Rights (DSAR) & Cookie Consent handlers
  root.querySelector("#btn-export-my-data")?.addEventListener("click", () => store.exportAllUserData());
  root.querySelector("#btn-account-export-data")?.addEventListener("click", () => store.exportAllUserData());
  root.querySelector("#btn-erase-local-data")?.addEventListener("click", () => {
    const ok = window.confirm("Erase all locally stored packaging projects, uploaded assets, preferences, and sign out?");
    if (ok) void store.eraseAllLocalData();
  });
  root.querySelector("#btn-open-cookie-prefs")?.addEventListener("click", () => store.setState({ cookieModalOpen: true }));
  root.querySelector("#btn-footer-cookies")?.addEventListener("click", () => store.setState({ cookieModalOpen: true }));
  root.querySelector("#btn-cookie-essential")?.addEventListener("click", () => store.setCookieConsent("reject_non_essential"));
  root.querySelector("#btn-cookie-allow")?.addEventListener("click", () => store.setCookieConsent("allow_all"));
  root.querySelector("#btn-cookie-customize")?.addEventListener("click", () => store.setState({ cookieModalOpen: true }));
  root.querySelector("#btn-close-cookie-modal")?.addEventListener("click", () => store.setState({ cookieModalOpen: false }));
  root.querySelector("#cookie-modal-backdrop")?.addEventListener("click", (e) => {
    if (e.target.id === "cookie-modal-backdrop") store.setState({ cookieModalOpen: false });
  });
  root.querySelector("#btn-modal-essential")?.addEventListener("click", () => store.setCookieConsent("reject_non_essential"));
  root.querySelector("#btn-modal-save-prefs")?.addEventListener("click", () => {
    store.setCookieConsent("custom", {
      sessionPersistence: Boolean(root.querySelector("#chk-pref-session")?.checked),
      calibrationTelemetry: Boolean(root.querySelector("#chk-pref-telemetry")?.checked)
    });
  });

  root.querySelector("#btn-forgot-pass")?.addEventListener("click", () => store.setState({ loginSubView: "reset_password", authError: null }));
  root.querySelector("#btn-back-login")?.addEventListener("click", () => store.setState({ loginSubView: "credentials", resetPasswordNotice: null }));
  root.querySelector("#btn-send-reset")?.addEventListener("click", () => {
    const email = root.querySelector("#reset-email")?.value.trim();
    if (!email || !email.includes("@")) {
      store.setState({ resetPasswordNotice: "Please enter a valid email address first." });
      return;
    }
    void store.sendPasswordReset(email);
  });

  root.querySelector("#btn-next-sku")?.addEventListener("click", () => store.setState({ collageSkuIndex: (state.collageSkuIndex + 1) % 3 }));
}
