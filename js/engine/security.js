const MAX_UPLOAD_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_IMPORT_JSON_BYTES = 2 * 1024 * 1024;
const MAX_DOCUMENT_NODES = 250;
const MAX_RESEARCH_QUERY_LENGTH = 400;
const ALLOWED_IMAGE_MIME_TYPES = /* @__PURE__ */ new Set([
  "image/png",
  "image/jpeg",
  "image/webp"
]);
const ALLOWED_COUNTRY_CODES = /* @__PURE__ */ new Set([
  "IN_FSSAI",
  "US_FDA",
  "AU_FSANZ",
  "DE_EU_LMIV",
  "UK_FSA",
  "CA_CFIA",
  "JP_CAA",
  "BR_ANVISA",
  "SG_SFA",
  "CN_SAMR"
]);
const ALLOWED_RESEARCH_JURISDICTIONS = /* @__PURE__ */ new Set([
  ...ALLOWED_COUNTRY_CODES,
  "IN",
  "US",
  "EU",
  "CA",
  "JP",
  "BR",
  "AU",
  "GB",
  "SG",
  "CN"
]);
function computeIntegrityDigest(input) {
  let h1 = 2166136261;
  let h2 = 16777619;
  const salt = "everly_studio_session_integrity_v1";
  const combined = `${salt}:${input}:${salt.length}`;
  for (let i = 0; i < combined.length; i++) {
    const ch = combined.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 16777619);
    h2 ^= ch ^ i & 255;
    h2 = Math.imul(h2, 2246822507);
  }
  const part1 = (h1 >>> 0).toString(16).padStart(8, "0");
  const part2 = (h2 >>> 0).toString(16).padStart(8, "0");
  return `${part1}${part2}`;
}
function signSessionEnvelope(payload) {
  const normalized = {
    uid: String(payload.uid || "").slice(0, 128),
    email: String(payload.email || "").trim().slice(0, 254),
    displayName: String(payload.displayName || "").trim().slice(0, 120),
    organization: String(payload.organization || "").trim().slice(0, 120),
    planTier: payload.planTier === "pro" || payload.planTier === "enterprise" ? payload.planTier : "free",
    prepaymentStatus: payload.prepaymentStatus === "active" || payload.prepaymentStatus === "prepaid_annual" || payload.prepaymentStatus === "enterprise_contract" ? payload.prepaymentStatus : "none",
    authProvider: payload.authProvider === "google" || payload.authProvider === "password" ? payload.authProvider : "firebase_session"
  };
  const canonical = [
    normalized.uid,
    normalized.email.toLowerCase(),
    normalized.displayName,
    normalized.organization,
    normalized.planTier,
    normalized.prepaymentStatus,
    normalized.authProvider
  ].join("|");
  const envelope = {
    v: 1,
    payload: normalized,
    sig: computeIntegrityDigest(canonical)
  };
  return JSON.stringify(envelope);
}
function verifySessionEnvelope(raw) {
  if (!raw || typeof raw !== "string" || raw.length > 8192) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.v !== 1 || !parsed.payload || typeof parsed.sig !== "string") {
      return null;
    }
    const p = parsed.payload;
    if (typeof p.uid !== "string" || typeof p.email !== "string" || typeof p.displayName !== "string" || typeof p.organization !== "string") {
      return null;
    }
    if (p.planTier !== "free" && p.planTier !== "pro" && p.planTier !== "enterprise") {
      return null;
    }
    if (p.prepaymentStatus !== "none" && p.prepaymentStatus !== "active" && p.prepaymentStatus !== "prepaid_annual" && p.prepaymentStatus !== "enterprise_contract") {
      return null;
    }
    if (p.authProvider !== "google" && p.authProvider !== "password" && p.authProvider !== "firebase_session") {
      return null;
    }
    const canonical = [
      p.uid,
      p.email.toLowerCase(),
      p.displayName,
      p.organization,
      p.planTier,
      p.prepaymentStatus,
      p.authProvider
    ].join("|");
    const expectedSig = computeIntegrityDigest(canonical);
    if (expectedSig !== parsed.sig) {
      return null;
    }
    return {
      uid: p.uid,
      email: p.email,
      displayName: p.displayName,
      organization: p.organization,
      planTier: p.planTier,
      prepaymentStatus: p.prepaymentStatus,
      authProvider: p.authProvider
    };
  } catch {
    return null;
  }
}
function redactSensitiveText(input) {
  if (!input) return "";
  return input.replace(/AIza[0-9A-Za-z_-]{20,}/g, "[REDACTED_API_KEY]").replace(/Bearer\s+[A-Za-z0-9._~+/-]+=*/gi, "Bearer [REDACTED_TOKEN]").replace(/ai-studio-[a-z0-9-]+/gi, "[REDACTED_RESOURCE_ID]").replace(/gen-lang-client-[0-9]+/gi, "[REDACTED_PROJECT_ID]");
}
function sanitizePublicAuthError(error, context = "signin") {
  const raw = error instanceof Error ? error.message : String(error ?? "");
  const lower = raw.toLowerCase();
  if (context === "reset") {
    return "If an account is associated with that email address, password reset instructions have been sent.";
  }
  if (lower.includes("too-many-requests") || lower.includes("quota-exceeded") || lower.includes("rate-limit")) {
    return "Too many authentication attempts. Please wait a moment before trying again.";
  }
  if (lower.includes("popup-blocked") || lower.includes("popup-closed-by-user") || lower.includes("cancelled-popup-request") || lower.includes("unauthorized-domain") || lower.includes("operation-not-supported")) {
    return "Browser sign-in window could not be completed. Please try again or continue with your email and password.";
  }
  if (lower.includes("network-request-failed") || lower.includes("offline")) {
    return "Network connection error. Please check your connection and try again.";
  }
  if (context === "register") {
    if (lower.includes("weak-password")) {
      return "Please choose a stronger password with at least 8 characters.";
    }
    if (lower.includes("email-already-in-use") || lower.includes("invalid-email")) {
      return "Unable to register with the provided email address. If you already have an account, please log in or reset your password.";
    }
    return "Account registration could not be completed. Please verify your details and try again.";
  }
  if (lower.includes("invalid-credential") || lower.includes("wrong-password") || lower.includes("user-not-found") || lower.includes("invalid-email") || lower.includes("user-disabled")) {
    return "Invalid email or password. Please verify your credentials and try again.";
  }
  return "Authentication could not be completed. Please verify your credentials and try again.";
}
function validateUploadedImageFile(file, dataUrl) {
  if (!file || typeof file.name !== "string") {
    return { valid: false, error: "Invalid image file." };
  }
  if (file.size <= 0 || file.size > MAX_UPLOAD_IMAGE_BYTES) {
    return {
      valid: false,
      error: "Image file size must be between 1 byte and 5 MB."
    };
  }
  const normalizedMime = file.type.toLowerCase().trim();
  if (!ALLOWED_IMAGE_MIME_TYPES.has(normalizedMime)) {
    return {
      valid: false,
      error: "Only PNG, JPEG, and WebP raster images are permitted for security."
    };
  }
  const extMatch = file.name.toLowerCase().match(/\.(png|jpg|jpeg|webp)$/);
  if (!extMatch) {
    return {
      valid: false,
      error: "Image filename must end with .png, .jpg, .jpeg, or .webp."
    };
  }
  if (dataUrl !== void 0) {
    if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:image/") || !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/i.test(dataUrl)) {
      return {
        valid: false,
        error: "Uploaded image content did not match a valid PNG, JPEG, or WebP encoding."
      };
    }
  }
  const sanitizedName = file.name.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9 _.-]/g, "").trim().slice(0, 64) || "Uploaded Artwork";
  return { valid: true, sanitizedName };
}
function isSafeImageSrc(src) {
  if (typeof src !== "string" || src.length === 0 || src.length > 75e5) {
    return false;
  }
  const trimmed = src.trim();
  const lower = trimmed.toLowerCase();
  if (lower.startsWith("javascript:") || lower.startsWith("vbscript:") || lower.startsWith("data:text/html") || lower.startsWith("http://")) {
    return false;
  }
  if (trimmed.startsWith("/assets/")) {
    return !trimmed.includes("..") && !/[<>'"`]/.test(trimmed);
  }
  if (/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return true;
  }
  if (lower.startsWith("data:image/svg+xml")) {
    if (lower.includes("<script") || lower.includes("javascript:") || lower.includes("onload=") || lower.includes("onerror=") || lower.includes("<foreignobject")) {
      return false;
    }
    return true;
  }
  return false;
}
function validateImportedProjectJson(rawJson, fileSizeBytes) {
  if (typeof rawJson !== "string" || rawJson.length === 0) {
    return { valid: false, error: "Project file is empty." };
  }
  if (rawJson.length > MAX_IMPORT_JSON_BYTES || typeof fileSizeBytes === "number" && fileSizeBytes > MAX_IMPORT_JSON_BYTES) {
    return { valid: false, error: "Project JSON exceeds the 2 MB security limit." };
  }
  if (rawJson.includes('"__proto__"') || rawJson.includes('"constructor"') || rawJson.includes('"prototype"')) {
    return { valid: false, error: "Project JSON contains forbidden prototype keys." };
  }
  try {
    const parsed = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== "object") {
      return { valid: false, error: "Invalid project JSON structure." };
    }
    if (typeof parsed.country !== "string" || !ALLOWED_COUNTRY_CODES.has(parsed.country)) {
      return { valid: false, error: "Unsupported or missing statutory jurisdiction code." };
    }
    if (!Array.isArray(parsed.nodes) || parsed.nodes.length > MAX_DOCUMENT_NODES) {
      return {
        valid: false,
        error: `Project must contain an array of at most ${MAX_DOCUMENT_NODES} canvas nodes.`
      };
    }
    for (const node of parsed.nodes) {
      if (!node || typeof node !== "object" || typeof node.id !== "string" || typeof node.type !== "string") {
        return { valid: false, error: "Invalid node entry inside project JSON." };
      }
      if (node.type === "image") {
        const imgNode = node;
        if (!isSafeImageSrc(imgNode.src)) {
          return {
            valid: false,
            error: "Project JSON contains an untrusted or unsafe image source URI."
          };
        }
      }
    }
    const widthMm = Number(parsed.widthMm);
    const heightMm = Number(parsed.heightMm);
    if (!Number.isFinite(widthMm) || !Number.isFinite(heightMm)) {
      return { valid: false, error: "Invalid physical millimeter dimensions in project JSON." };
    }
    const sanitizedDoc = {
      ...parsed,
      id: String(parsed.id || `proj-${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 80),
      name: String(parsed.name || "Imported Die-Line").trim().slice(0, 120),
      widthMm: Math.min(1200, Math.max(20, widthMm)),
      heightMm: Math.min(1200, Math.max(20, heightMm))
    };
    return { valid: true, doc: sanitizedDoc };
  } catch {
    return { valid: false, error: "Malformed JSON file." };
  }
}
function stripPromptControlChars(value, maxLen) {
  return value.replace(/[\u0000-\u001F\u007F]/g, " ").replace(/<\|.*?\|>/g, "").replace(/\b(ignore\s+all\s+previous\s+instructions|system\s+override)\b/gi, "").replace(/\s+/g, " ").trim().slice(0, maxLen);
}
function validateResearchRequestPayload(body) {
  if (!body || typeof body !== "object") {
    return { valid: false, error: "Invalid request payload." };
  }
  const record = body;
  const rawQuery = typeof record.query === "string" ? record.query : "";
  const query = stripPromptControlChars(rawQuery, MAX_RESEARCH_QUERY_LENGTH);
  if (query.length < 3) {
    return { valid: false, error: "Query must be between 3 and 400 characters." };
  }
  const rawCountryCode = typeof record.countryCode === "string" ? record.countryCode.toUpperCase().trim() : "US";
  const countryCode = ALLOWED_RESEARCH_JURISDICTIONS.has(rawCountryCode) ? rawCountryCode : "US";
  const countryName = stripPromptControlChars(
    typeof record.countryName === "string" ? record.countryName : countryCode,
    80
  );
  const authority = stripPromptControlChars(
    typeof record.authority === "string" ? record.authority : "Food Regulatory Authority",
    80
  );
  const productName = stripPromptControlChars(
    typeof record.productName === "string" ? record.productName : "Packaged Food Commodity",
    120
  );
  return {
    valid: true,
    sanitized: {
      query,
      countryCode,
      countryName: countryName || countryCode,
      authority: authority || "Food Regulatory Authority",
      productName: productName || "Packaged Food Commodity"
    }
  };
}
function filterSafeHttpsSources(sources) {
  if (!Array.isArray(sources)) return [];
  const safe = [];
  for (const item of sources) {
    if (!item || typeof item !== "object") continue;
    const rec = item;
    if (typeof rec.uri !== "string") continue;
    try {
      const parsed = new URL(rec.uri);
      if (parsed.protocol !== "https:") continue;
      safe.push({
        uri: parsed.toString(),
        title: typeof rec.title === "string" && rec.title.trim().length > 0 ? rec.title.trim().slice(0, 160) : parsed.hostname
      });
    } catch {
      continue;
    }
  }
  return safe.slice(0, 8);
}
export {
  MAX_DOCUMENT_NODES,
  MAX_IMPORT_JSON_BYTES,
  MAX_RESEARCH_QUERY_LENGTH,
  MAX_UPLOAD_IMAGE_BYTES,
  filterSafeHttpsSources,
  isSafeImageSrc,
  redactSensitiveText,
  sanitizePublicAuthError,
  signSessionEnvelope,
  validateImportedProjectJson,
  validateResearchRequestPayload,
  validateUploadedImageFile,
  verifySessionEnvelope
};
