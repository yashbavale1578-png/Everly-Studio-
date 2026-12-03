import { createLabelComplianceLabComponent } from "./LabelComplianceLab.js";
import { createArchitectureStackExplorerComponent } from "./ArchitectureStackExplorer.js";

const mountedRoots = new Map();
let cachedLabComponent = null;
let cachedArchComponent = null;

/**
 * Cleanly unmount all active React 18 roots before the host shell re-renders its HTML.
 */
export function unmountReactIslands() {
  mountedRoots.forEach((reactRoot) => {
    try {
      reactRoot.unmount();
    } catch {
      // Ignore already-unmounted container errors
    }
  });
  mountedRoots.clear();
}

/**
 * Mount interactive React 18 islands inside any matching containers in `containerRoot`.
 * Works with React 18 & ReactDOM 18 loaded via defer scripts in `index.html`.
 */
export function mountReactIslands(containerRoot, callbacks = {}) {
  if (!containerRoot) return;
  const React = window.React;
  const ReactDOM = window.ReactDOM;

  if (!React || !ReactDOM || typeof ReactDOM.createRoot !== "function") {
    // If deferred React scripts are still finishing on initial paint, mount right after load.
    window.addEventListener(
      "load",
      () => mountReactIslands(containerRoot, callbacks),
      { once: true }
    );
    return;
  }

  unmountReactIslands();

  const labHost = containerRoot.querySelector("#react-compliance-lab-root");
  if (labHost) {
    if (!cachedLabComponent) {
      cachedLabComponent = createLabelComplianceLabComponent(React);
    }
    const root = ReactDOM.createRoot(labHost);
    root.render(
      React.createElement(cachedLabComponent, {
        initialCountry: callbacks.initialCountry || "IN_FSSAI",
        onCreateFromLab: callbacks.onCreateFromLab
      })
    );
    mountedRoots.set("lab", root);
  }

  const archHost = containerRoot.querySelector("#react-architecture-root");
  if (archHost) {
    if (!cachedArchComponent) {
      cachedArchComponent = createArchitectureStackExplorerComponent(React);
    }
    const root = ReactDOM.createRoot(archHost);
    root.render(React.createElement(cachedArchComponent));
    mountedRoots.set("arch", root);
  }
}
