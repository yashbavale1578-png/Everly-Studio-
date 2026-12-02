import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  signOut,
  onAuthStateChanged,
  setPersistence,
  browserLocalPersistence
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { redactSensitiveText, sanitizePublicAuthError } from "./engine/security.js";

let firebaseReadyPromise = null;
let cachedServices = null;

function sanitizePhotoUrl(raw) {
  if (typeof raw !== "string" || !raw.trim()) return "";
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:") return "";
    if (!parsed.hostname.endsWith("googleusercontent.com") && !parsed.hostname.endsWith("ggpht.com")) {
      return "";
    }
    return parsed.toString();
  } catch {
    return "";
  }
}

async function loadFirebaseConfig() {
  const res = await fetch("./firebase-applet-config.json", { cache: "no-store" });
  if (!res.ok) {
    throw new Error("Firebase client configuration file could not be loaded.");
  }
  const json = await res.json();
  if (!json || typeof json.apiKey !== "string" || typeof json.projectId !== "string") {
    throw new Error("Invalid Firebase client configuration.");
  }
  return json;
}

export async function initFirebase() {
  if (cachedServices) return cachedServices;
  if (!firebaseReadyPromise) {
    firebaseReadyPromise = (async () => {
      const config = await loadFirebaseConfig();
      const app = getApps().length > 0 ? getApps()[0] : initializeApp({
        apiKey: config.apiKey,
        authDomain: config.authDomain,
        projectId: config.projectId,
        storageBucket: config.storageBucket,
        messagingSenderId: config.messagingSenderId,
        appId: config.appId
      });

      const auth = getAuth(app);
      try {
        await setPersistence(auth, browserLocalPersistence);
      } catch {
        // Ignore persistence restriction in private browsing
      }

      const db = config.firestoreDatabaseId
        ? getFirestore(app, config.firestoreDatabaseId)
        : getFirestore(app);

      const googleProvider = new GoogleAuthProvider();
      googleProvider.addScope("profile");
      googleProvider.addScope("email");
      googleProvider.setCustomParameters({ prompt: "select_account" });

      cachedServices = { app, auth, db, config, googleProvider };
      return cachedServices;
    })();
  }
  return firebaseReadyPromise;
}

async function syncUserProfileToFirestore(db, user, overrides = {}) {
  const baseProfile = {
    uid: String(user.uid || "").slice(0, 128),
    email: String(user.email || "user@everly.studio").slice(0, 254),
    displayName: String(overrides.displayName || user.displayName || (user.email ? user.email.split("@")[0] : "Studio Designer")).slice(0, 120),
    photoURL: sanitizePhotoUrl(user.photoURL),
    organization: String(overrides.organization || "Everly Studio Workspace").slice(0, 120),
    planTier: "free",
    prepaymentStatus: "none",
    authProvider: user.providerData?.[0]?.providerId === "google.com" ? "google" : "password",
    emailVerified: Boolean(user.emailVerified)
  };

  try {
    const ref = doc(db, "users", user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        ...baseProfile,
        displayName: typeof data.displayName === "string" ? data.displayName.slice(0, 120) : baseProfile.displayName,
        organization: typeof data.organization === "string" ? data.organization.slice(0, 120) : baseProfile.organization,
        planTier: data.planTier === "pro" || data.planTier === "enterprise" ? data.planTier : "free",
        prepaymentStatus:
          data.prepaymentStatus === "active" ||
          data.prepaymentStatus === "prepaid_annual" ||
          data.prepaymentStatus === "enterprise_contract"
            ? data.prepaymentStatus
            : "none"
      };
    }

    if (user.emailVerified) {
      await setDoc(ref, {
        uid: baseProfile.uid,
        email: baseProfile.email,
        displayName: baseProfile.displayName,
        planTier: "free",
        prepaymentStatus: "none",
        organization: baseProfile.organization,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }
  } catch (err) {
    console.warn("[Everly Firebase] Profile sync skipped:", redactSensitiveText(err?.code || "permission_or_offline"));
  }

  return baseProfile;
}

export async function subscribeFirebaseAuth(onProfile) {
  try {
    const { auth, db } = await initFirebase();

    try {
      const redirectResult = await getRedirectResult(auth);
      if (redirectResult?.user) {
        const profile = await syncUserProfileToFirestore(db, redirectResult.user);
        onProfile(profile, true);
      }
    } catch {
      // Non-fatal redirect check failure
    }

    return onAuthStateChanged(auth, async (user) => {
      if (user) {
        const profile = await syncUserProfileToFirestore(db, user);
        onProfile(profile, false);
      } else {
        onProfile(null, false);
      }
    });
  } catch {
    return () => {};
  }
}

export async function signInWithGoogleAccount() {
  const { auth, db, googleProvider } = await initFirebase();
  try {
    const cred = await signInWithPopup(auth, googleProvider);
    return await syncUserProfileToFirestore(db, cred.user);
  } catch (err) {
    const code = err?.code || "";
    if (code === "auth/popup-blocked") {
      await signInWithRedirect(auth, googleProvider);
      return null;
    }
    throw err;
  }
}

export async function signInWithEmailPassword(email, password) {
  const { auth, db } = await initFirebase();
  const cred = await signInWithEmailAndPassword(auth, email, password);
  return await syncUserProfileToFirestore(db, cred.user);
}

export async function registerWithEmailPassword({ email, password, displayName, organization }) {
  const { auth, db } = await initFirebase();
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  if (displayName) {
    try {
      await updateProfile(cred.user, { displayName: String(displayName).slice(0, 120) });
    } catch {
      // Non-fatal
    }
  }
  return await syncUserProfileToFirestore(db, cred.user, { displayName, organization });
}

export async function sendFirebasePasswordReset(email) {
  const { auth } = await initFirebase();
  await sendPasswordResetEmail(auth, email);
}

export async function signOutFirebase() {
  try {
    const { auth } = await initFirebase();
    await signOut(auth);
  } catch {
    // Ignore if already signed out or offline
  }
}

export function formatFirebaseAuthError(err, context = "signin") {
  const code = String(err?.code || "");
  if (code === "auth/unauthorized-domain") {
    const host = typeof window !== "undefined" ? window.location.hostname : "your-domain";
    return `Domain "${host}" is not authorized in Firebase Auth yet. Add "${host}" in Firebase Console → Authentication → Settings → Authorized domains.`;
  }
  if (code === "auth/operation-not-allowed") {
    return "Google Sign-In is not enabled in Firebase Console → Authentication → Sign-in method.";
  }
  // Prevent account enumeration and avoid leaking internal provider error details
  const normalizedContext = context === "google" ? "signin" : context;
  return sanitizePublicAuthError(err, normalizedContext);
}
