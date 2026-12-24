# Security Notes

This document covers security considerations for users, contributors, and anyone auditing the Gemini Chat Exporter Chrome extension.

---

## Architecture Summary

```
Gemini tab (content.js)  →  Popup page (popup.js + exporters)  →  Local file download / clipboard
```

**Zero external communication:**
No data ever leaves your machine. There are no analytics, no telemetry, no tracking pixels, no remote API calls, and no third-party servers. All DOM scraping, formatting conversions, and archiving happen locally in your browser session.

---

## Permissions Breakdown

| Permission | Why it's needed | Scope & Restrictions |
|---|---|---|
| `activeTab` | Read the active tab when the user clicks the extension icon, including on-demand Google Search AI Mode exports | Temporary access granted only on explicit user click (no broad `*.google.com` or `<all_urls>` permission) |
| `scripting` | Inject `content.js` on demand into Gemini tabs open before install and Google Search AI Mode tabs | Constrained to `activeTab` and `host_permissions` |
| `downloads` | Save exported files (.md, .docx, .html, .zip, .json) to your computer | Local filesystem only via browser download API |
| `host_permissions` | Auto-run content script on Gemini and allow popup image fetches across Google media CDNs that redirect or block page CORS | Strictly limited to `https://gemini.google.com/*`, `https://lh3.google.com/*`, `https://*.googleusercontent.com/*`, `https://*.usercontent.google.com/*`, `https://*.gstatic.com/*`, and `https://*.ggpht.com/*` |

The extension requests **no** access to browsing history, bookmarks, storage, web requests, cookies outside Gemini session fetching, cameras, microphones, geolocation, or arbitrary origins.

---

## Hardening in v1.1.0

1. **Elimination of `web_accessible_resources`:**
   Previous versions exposed vendored libraries (`lib/*`) and exporters (`exporters/*`) to web page contexts via `web_accessible_resources`. In v1.1.0, this block has been completely removed. Extension internal scripts are strictly quarantined within the extension popup and background service worker.

2. **Idempotent Injection Guard:**
   `content.js` enforces `window.__geminiExporterLoaded` guards to prevent duplicate execution or memory leaks if script injection is triggered multiple times.

3. **Restricted Clipboard Writing:**
   The "Copy to Clipboard" feature uses standard `navigator.clipboard.writeText()` directly triggered by user click events. No clipboard reading permissions are requested or used.

---

## Known Risks and Mitigations

### 1. Exported HTML Reflects Rendered Gemini DOM

**Risk:** Model responses in HTML exports contain the rendered HTML produced by Gemini's web application. If a response contained unsanitised script tags or inline handlers, opening the exported file could execute them.

**Mitigation:** Gemini's frontend sanitises AI responses before inserting them into the DOM. Markdown, JSON, and DOCX exports convert or strip raw HTML constructs and are not affected by this risk.

### 2. Bundled Libraries

**Risk:** Third-party code (`turndown`, `turndown-plugin-gfm`, `jszip`, `docx`, `dompurify`) ships inside the extension.

**Mitigation:** Vite bundles it from the versions pinned in `package-lock.json`; nothing is loaded from the network at runtime.

---

## Threat Model

| Threat | In scope? | Status & Mitigation |
|---|---|---|
| Data exfiltration | ✗ No | Zero external requests; 100% local processing |
| Cross-site script injection | ✗ No | `host_permissions` restricts content script to `gemini.google.com` |
| Web page inspection of extension code | ✗ No | `web_accessible_resources` removed |
| Token / credential theft | ✗ No | No tokens or passwords read, stored, or forwarded |

---

## Reporting a Vulnerability

If you discover a security vulnerability, please open an issue or contact the maintainers directly.
