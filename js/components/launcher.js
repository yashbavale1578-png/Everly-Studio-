import { COUNTRY_LIST, COUNTRY_RULES } from "../engine/regulations/countries.js";
import { pdpAreaCm2, roundTo } from "../engine/units.js";
import { PRIMARY_NAV_PAGES, SITE_PAGES, shouldDisplayCookieBanner } from "../engine/typography.js";
import { isSafeImageSrc } from "../engine/security.js";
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
  const logoSrc = state.theme === "dark" ? "/assets/aistudio/image_4db357e5.png" : "/assets/aistudio/image_fdefe98a.png";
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
  const logoSrc = state.theme === "dark" ? "/assets/aistudio/image_4db357e5.png" : "/assets/aistudio/image_fdefe98a.png";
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

function renderFooter() {
  return `
    <footer class="site-footer">
      <div class="footer-inner">
        <div class="grid-4" style="gap:24px;">
          <div style="display:flex;flex-direction:column;gap:8px;">
            <div style="font-weight:800;font-size:1rem;">Everly Studio</div>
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
    pageHtml = renderSimplePage("Platform <span class='font-editorial'>Architecture</span>", "Built in pure HTML, CSS, JavaScript, Konva.js, and Firebase for zero-friction deployment.", [
      ["1. Canva-Style Millimeter Canvas", "Calibrated 2D Konva stage with 3mm outer bleed, 4mm safe zone, inline text editing, layers, drag-and-drop, and smart snapping."],
      ["2. Deterministic Rule Engine", "Instant client-side auditing across 10 jurisdictions with 1-Click Auto-Fix and exact legal citations."],
      ["3. Firebase Google Auth", "Real Google OAuth 2.0 via Firebase Authentication with Firestore profile provisioning."],
      ["4. Press-Ready Export", "Export high-resolution PNG, JPG, print PDF with bleed, project JSON, and official compliance audit certificates."]
    ]);
  } else if (state.activePage === "pricing") {
    pageHtml = renderSimplePage("Plans &amp; <span class='font-editorial'>Licensing</span>", "Access tiers for indie CPG brands, enterprise packaging teams, and government agencies.", [
      ["Studio Indie Free", "Full Canva-style millimeter canvas, 10-country deterministic validator, and client-side PNG/PDF export."],
      ["CPG Brand Pro", "Shared Brand Kits, multi-market translation, and AI-assisted packaging compliance audits."],
      ["Government &amp; Enterprise", "Custom Firestore rulebooks, SSO integration, and formal Compliance Audit Certificates."]
    ]);
  } else if (state.activePage === "about") {
    pageHtml = renderSimplePage("About <span class='font-editorial'>Everly Studio</span>", "Bridging packaging design and statutory food-safety compliance.", [
      ["For Companies", "Design labels once and localize them safely across 10 major global food and beverage markets."],
      ["For Regulators", "Verify typography heights, allergen formatting, and front-of-pack warnings in seconds."]
    ]);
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

  root.innerHTML = `
    ${renderHeader(state)}
    <main id="main-content" class="page-container">${pageHtml}</main>
    ${renderFooter()}
    ${renderCookieBannerAndModal(state)}
  `;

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
