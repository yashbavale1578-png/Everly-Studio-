import { applyTheme, store } from "./state.js";
import { renderLauncher } from "./components/launcher.js";
import { renderEditor } from "./components/editor.js";
import { unmountReactIslands } from "./react/mountReactIslands.js";
import { MIN_LOADING_DURATION_MS, computeLoadingProgress } from "./engine/typography.js";

function initSplashAnimation() {
  const params = new URLSearchParams(window.location.search);
  if (params.get("skipSplash") === "1" || sessionStorage.getItem("everly_splash_seen") === "1") return;
  try {
    sessionStorage.setItem("everly_splash_seen", "1");
  } catch {
    // Ignore
  }

  const splash = document.createElement("div");
  splash.id = "everly-splash";
  splash.className = "splash-screen";
  splash.setAttribute("role", "status");
  splash.setAttribute("aria-label", "Loading Everly Studio workspace");

  splash.innerHTML = `
    <div class="splash-video-wrap">
      <video
        id="everly-splash-video"
        src="./assets/aistudio/gemini_generated_video_f7f5db46_0a7f2922.mp4"
        autoplay
        muted
        playsinline
        preload="auto"
      ></video>
      <div class="splash-watermark-mask"></div>
    </div>
    <div class="splash-progress-wrap">
      <div class="splash-progress-track">
        <div id="splash-progress-fill" class="splash-progress-fill"></div>
      </div>
    </div>
    <div class="splash-controls">
      <button type="button" class="btn btn-outline btn-sm" id="splash-mute-btn" style="border-color:rgba(237,235,224,0.2);color:#EDEBE0;">Unmute</button>
      <button type="button" class="btn btn-outline btn-sm" id="splash-skip-btn" style="border-color:rgba(237,235,224,0.2);color:#EDEBE0;">Skip</button>
    </div>
  `;

  document.body.appendChild(splash);

  const videoEl = document.getElementById("everly-splash-video");
  const fillEl = document.getElementById("splash-progress-fill");
  const muteBtn = document.getElementById("splash-mute-btn");
  const skipBtn = document.getElementById("splash-skip-btn");

  if (videoEl) {
    videoEl.play().catch(() => {});
  }

  let closed = false;
  const finishSplash = () => {
    if (closed) return;
    closed = true;
    clearInterval(timer);
    if (fillEl) fillEl.style.width = "100%";
    splash.classList.add("fading-out");
    setTimeout(() => splash.remove(), 650);
  };

  const start = performance.now();
  const timer = setInterval(() => {
    const elapsed = performance.now() - start;
    const { progressPercent } = computeLoadingProgress(elapsed, MIN_LOADING_DURATION_MS);
    if (fillEl) fillEl.style.width = `${progressPercent}%`;
    if (elapsed >= MIN_LOADING_DURATION_MS) {
      finishSplash();
    }
  }, 80);

  if (muteBtn && videoEl) {
    muteBtn.addEventListener("click", () => {
      videoEl.muted = !videoEl.muted;
      muteBtn.textContent = videoEl.muted ? "Unmute" : "Mute";
      if (!videoEl.muted) videoEl.play().catch(() => {});
    });
  }

  if (skipBtn) {
    skipBtn.addEventListener("click", finishSplash);
  }
}

function ensureToastHost() {
  if (!document.getElementById("everly-toast")) {
    const toast = document.createElement("div");
    toast.id = "everly-toast";
    toast.className = "everly-toast";
    toast.setAttribute("role", "status");
    document.body.appendChild(toast);
  }
}

function renderApp() {
  const root = document.getElementById("app");
  if (!root) return;
  const activeDoc = store.getActiveProject();
  if (activeDoc) {
    unmountReactIslands();
    renderEditor(root, activeDoc);
  } else {
    renderLauncher(root);
  }
}

applyTheme(store.state.theme);
ensureToastHost();
initSplashAnimation();
store.subscribe(renderApp);
store.initAuth();
void store.loadRegulationsDataset();
renderApp();

window.addEventListener("hashchange", () => {
  if (window.location.hash === "#login" && !store.getActiveProject()) {
    store.setState({ activePage: "login" });
  }
});

window.addEventListener("scroll", () => {
  const bar = document.getElementById("scroll-progress-bar");
  if (!bar) return;
  const docEl = document.documentElement;
  const max = Math.max(1, docEl.scrollHeight - docEl.clientHeight);
  const pct = Math.min(100, Math.max(4, (window.scrollY / max) * 100));
  bar.style.width = `${pct}%`;
}, { passive: true });
