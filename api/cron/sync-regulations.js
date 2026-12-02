import crypto from "crypto";
import { redactSensitiveText } from "../../js/engine/security.js";

const UPSTREAM_TIMEOUT_MS = 20_000;

function timingSafeBearerMatch(headerValue, expectedSecret) {
  if (typeof headerValue !== "string" || typeof expectedSecret !== "string" || !expectedSecret) {
    return false;
  }
  const expected = `Bearer ${expectedSecret}`;
  const a = Buffer.from(headerValue, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function isAllowedHttpsUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    return !(
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "::1" ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      host.startsWith("169.254.") ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    );
  } catch {
    return false;
  }
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("X-Content-Type-Options", "nosniff");

  if (req.method !== "GET" && req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  // Fail closed: require CRON_SECRET to be explicitly configured
  const secret = (process.env.CRON_SECRET || "").trim();
  if (!secret) {
    return res.status(503).json({ error: "Cron endpoint disabled: CRON_SECRET is not configured." });
  }

  const auth = String(req.headers.authorization || "");
  if (!timingSafeBearerMatch(auth, secret)) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const apiKey = process.env.AGENT_ROUTER_API_KEY;
  const baseUrl = (process.env.AGENT_ROUTER_BASE_URL || "").trim().replace(/\/$/, "");
  const model = (process.env.AGENT_ROUTER_MODEL || "gpt-4o-mini").trim().slice(0, 80);

  if (!apiKey || !baseUrl) {
    return res.status(200).json({
      status: "skipped",
      reason: "Upstream AI router credentials are not configured."
    });
  }

  if (!isAllowedHttpsUrl(baseUrl)) {
    return res.status(500).json({ error: "Invalid upstream AI router URL configuration." });
  }

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`
      },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      body: JSON.stringify({
        model,
        temperature: 0.1,
        max_tokens: 900,
        messages: [
          {
            role: "system",
            content:
              "Check for newly enforced food packaging and labeling amendments across India (FSSAI/LMPC), US (FDA), AU/NZ (FSANZ), EU/Germany (LMIV/PPWR), UK (FSA/Defra), Canada (CFIA), Japan (CAA), Brazil (ANVISA), Singapore (SFA/HPB), and China (SAMR/NHC). Return a JSON array of pending_review updates with official HTTPS URLs only."
          },
          {
            role: "user",
            content: `Monthly regulatory check for ${new Date().toISOString().slice(0, 10)}`
          }
        ]
      })
    });

    if (!response.ok) {
      return res.status(502).json({ error: "Upstream regulatory sync returned an error." });
    }

    const data = await response.json();
    const rawSummary = typeof data?.choices?.[0]?.message?.content === "string"
      ? data.choices[0].message.content
      : "";

    return res.status(200).json({
      status: "checked",
      checkedAt: new Date().toISOString(),
      reviewStatus: "pending_review",
      summary: redactSensitiveText(rawSummary).slice(0, 6000)
    });
  } catch {
    return res.status(500).json({ error: "Monthly regulatory sync failed." });
  }
}
