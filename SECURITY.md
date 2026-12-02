# Security Policy — Everly Studio

## Reporting a Vulnerability
If you discover a security vulnerability in Everly Studio, please report it responsibly before public disclosure:
- **Email**: `security@everly.studio`
- **Include**: Affected file or endpoint, reproduction steps, and expected impact. Do not include live user data or secrets.

## Architecture & Security Controls
- **Client-Side Design Workspace**: Pure HTML, CSS, and JavaScript (ES modules) with contextual HTML/SVG escaping, validated raster image uploads (`.png`, `.jpg`, `.jpeg`, `.webp`, max 5 MB), and prototype-pollution checks on imported project JSON.
- **Authentication & Data Rules**: Firebase Authentication (Google OAuth 2.0 & Email/Password) paired with deny-by-default Firestore security rules (`firestore.rules`) that enforce ownership, schema allowlists, and `email_verified` requirements on writes.
- **Serverless API Hardening**: Strict `POST` + `application/json` validation, 32 KB payload cap, per-IP rate limiting, prompt-injection stripping, HTTPS-only upstream validation, fail-closed `CRON_SECRET` timing-safe verification, and secret redaction.
- **HTTP Security Headers**: Configured in `vercel.json` (CSP, HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`).

## Scope & Limitations
Automated compliance checks and security headers reduce common risks but do not constitute legal certification or guarantee immunity from vulnerabilities. Always review production Firebase rules, environment secrets, and regulatory labels with qualified security and legal professionals.
