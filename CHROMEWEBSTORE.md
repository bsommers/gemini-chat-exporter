# Chrome Web Store Metadata & Listing Specification

> **Single Source of Truth** for Chrome Web Store Developer Dashboard listing metadata, permissions justifications, privacy disclosures, and version history.

---

## 1. Store Listing Metadata

| Field | Value / Content | Character Limit / Requirement |
|---|---|---|
| **Extension Name** | Gemini Chat Exporter | Max 45 characters (Current: 20) |
| **Short Description** | Export Gemini chat sessions to Markdown, Word (.docx), Single Webpage, ZIP, or JSON. | Max 132 characters (Current: 86) |
| **Category** | Productivity / Developer Tools | Required |
| **Language** | English | Primary |
| **Version** | 1.2.1 | Must match `manifest.json` |

### Detailed Store Description

```text
Export your Google Gemini (gemini.google.com) conversations to 5 document formats with a single click.

Whether you need to save chat histories into your personal knowledge base (Obsidian, Notion, Logseq), share formatted reports in Microsoft Word, archive chats with offline images, or create structured JSON backups, Gemini Chat Exporter handles it seamlessly on your local device.

KEY FEATURES:
• Markdown (.md), with code fences and tables
• Word Document (.docx)
• Single Webpage (.html) with images from Gemini's replies embedded
• Webpage + Images (.zip)
• Structured JSON (.json)
• Copy to Clipboard as Markdown

PRIVACY:
• Conversion happens in your browser.
• No analytics or telemetry.

LIMITATIONS:
• Video, audio and uploaded files are not downloaded.

Not affiliated with or endorsed by Google.

HOW TO USE:
1. Open any chat on gemini.google.com.
2. Click the Gemini Chat Exporter icon in your toolbar.
3. Choose your desired export format — the file will download automatically.
```

---

## 2. Permissions Justifications (Plain-English Review Justifications)

The Chrome Web Store review team requires explicit, specific explanations for every requested permission.

| Permission / Host Permission | Review Justification |
|---|---|
| `downloads` | Required to trigger local file downloads (`.md`, `.docx`, `.html`, `.zip`, `.json`) directly to the user's default Downloads folder without intermediate server round-trips. |
| `scripting` | Required to inject `content.js` on-demand into Gemini tabs that were opened prior to installing or updating the extension, eliminating the need for users to reload active tabs. |
| `activeTab` | Required to access and interact with the active Gemini tab when the user clicks the extension action icon. |
| `host_permissions: https://lh3.google.com/*`, `https://*.googleusercontent.com/*` | Google serves the images in a chat, including the user's uploads, from these hosts. The popup downloads them during an export so they can be saved in the file. |
| `host_permissions: https://gemini.google.com/*` | Restricts content script execution and DOM scraping strictly to Google Gemini domains. The extension cannot interact with or access any other websites. |

---

## 3. Privacy & Data Use Disclosures

| Disclosure Item | Declaration | Details |
|---|---|---|
| **Single Purpose** | Yes | Exporting active Google Gemini chat sessions to local document files. |
| **Collects Personal Data?** | **No** | No user identifiers, emails, names, or accounts are collected. |
| **Collects Health/Financial Info?** | **No** | None. |
| **Collects Authentication Info?** | **No** | Session cookies are used strictly in-memory by standard browser fetch for downloading images already present on the active page. No credentials or session tokens are stored, logged, or transmitted. |
| **Collects Web History?** | **No** | Only interacts with the active `gemini.google.com` tab upon user click. |
| **Transfers Data to Third Parties?** | **No** | Zero data is transferred off the user's computer. |

---

## 4. Version History

- **v1.2.1** *(Markdown Image ZIP Bugfix)*:
  - Fixed Markdown export with images falling back to external CDN URLs instead of bundling a `.zip` archive with an `images/` folder.
  - Added two-pass image fetching (`credentials: 'include'` with fallback to `'omit'` for `Access-Control-Allow-Origin: *` CDNs), MIME and magic-byte validation, additional Google image CDN host permissions (`*.usercontent.google.com`, `*.gstatic.com`, `*.ggpht.com`), sibling model-turn image capture, and non-base64 `data:` URI / prefixed placeholder handling.
- **v1.2.0** *(AI Mode & Firefox Release)*:
  - Added Google Search AI Mode export support (`google.com/search`, `google.com/webhp`, and `share.google/aimode/*`) via `activeTab` on-demand injection with no broad `google.com` host permissions.
  - Added Firefox 140+ build, cross-platform `install.sh`, and browser packaging script (`npm run package`).
  - Added full chat history auto-scroll, uploaded image capture via popup host permissions, and Markdown image ZIP export.
- **v1.1.0** *(Modernization Release)*:
  - Added support for Gemini Thinking / Deep Reasoning trace extraction.
  - Added LaTeX / KaTeX math equation extraction and Markdown math formatting.
  - Added Grounding citations & web sources extraction.
  - Added Python code execution cell extraction.
  - Added user multimodal attachment extraction.
  - Added Structured JSON export format.
  - Integrated DOMPurify HTML sanitization for XSS prevention.
  - Migrated to clean `src/` $\rightarrow$ `dist/` bundling pipeline with full automated Vitest suite.
- **v1.0.0** *(Initial Release)*:
  - Initial support for Markdown, DOCX, Single HTML, and HTML ZIP exports.
