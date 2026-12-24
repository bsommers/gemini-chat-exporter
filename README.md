# Gemini Chat Exporter

> **⚠️ Disclaimer:** This software is provided "as is" with no warranty. All users assume full responsibility for its use. See [DISCLAIMER.md](DISCLAIMER.md) for details.

A privacy-first, zero-telemetry Chrome and Firefox extension (Manifest V3) that exports [Gemini](https://gemini.google.com) and Google Search AI Mode sessions to Markdown, Word Document, Webpage, ZIP, or structured JSON in one click.

[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](https://www.gnu.org/licenses/gpl-3.0)

---

## Features

| Format | Output | Capabilities |
|---|---|---|
| **Markdown** | `.md` | GFM tables, language-fenced code blocks, KaTeX math expressions, expandable thinking process blocks, image references |
| **Word Document** | `.docx` | Headings, nested lists, tables with shaded headers, thinking blocks, proportional image scaling |
| **Single Webpage** | `.html` | Self-contained dark-mode document with base64 embedded images, formatted tables, LaTeX math, and thinking details |
| **Webpage + Images** | `.zip` | `index.html` + `styles.css` + separate `images/` directory with relative paths |
| **Structured JSON** | `.json` | Full conversation metadata, title, ISO timestamps, user turns, model turns, thinking thoughts, attachments, and base64 assets |
| **Copy to Clipboard** | Clipboard | Instant 1-click copy of full Markdown conversation to clipboard |

---

## Installation

```bash
git clone https://github.com/bsommers/gemini-chat-exporter
cd gemini-chat-exporter
./install.sh
```

Then finish in your browser as the script describes. Full steps, including a permanent Firefox install, are in [docs/INSTALL.md](docs/INSTALL.md).

---

## Usage

1. Open [gemini.google.com](https://gemini.google.com) or a Google Search AI Mode conversation (`google.com` AI Mode or a `share.google/aimode/...` link).
2. Click the **Gemini Exporter** icon in your toolbar.
3. Click your desired export format or **Copy to Clipboard**. The file downloads automatically.

> **Tip:** Google Search AI Mode uses `activeTab` on-demand injection—no broad `google.com` host permission is required. If you already had a Gemini tab open before installing or updating the extension, click the popup and it automatically injects `content.js` without requiring a page refresh.

---

## How It Works

```
                       ┌─────────────────────────┐
                       │  gemini.google.com Tab  │
                       │       (content.js)      │
                       └────────────┬────────────┘
                                    │
                       1. Scrapes turns, KaTeX math,
                          code blocks, thinking blocks,
                          user attachments, images
                                    ▼
┌────────────────────────────────────────────────────────┐
│                      Extension Popup                   │
│                        (popup.js)                      │
│  ┌──────────────────────────────────────────────────┐  │
│  │              Exporters (src/exporters)           │  │
│  │ • markdown.ts (Turndown + GFM tables)            │  │
│  │ • json.ts (structured JSON)                      │  │
│  │ • docx.ts                                        │  │
│  │ • htmlSingle.ts & htmlLinked.ts (JSZip)          │  │
│  └──────────────────────────────────────────────────┘  │
└────────────┬─────────────────────────────┬─────────────┘
             │                             │
             ▼                             ▼
   chrome.downloads.download()    navigator.clipboard.writeText()
```

### Modern DOM Selectors Used:

| Element | Selector / Strategy |
|---|---|
| Chat Container | `infinite-scroller.chat-history` |
| User Turns | `user-query` |
| AI Turns | `model-response` |
| Conversation Title | Active sidebar conversation link (`[data-test-id="conversation-title"]`, selected anchor) with fallback to header title, first user prompt, and document title |
| Code Blocks | `code-block` elements converted to `<pre><code class="language-...">` with buttons stripped |
| LaTeX Math | KaTeX annotations (`<annotation encoding="application/x-tex">`) converted to `$math$` or `$$math$$` |
| Thinking Blocks | `<details class="gemini-thought">` preserving model reasoning steps |
| User Attachments | Uploaded images extracted and mapped to `turn.attachments` |

---

## Development & Testing

Source lives in `src/`. Tests use Vitest and JSDOM. `src/manifest.json` is the Chrome manifest; `src/manifest.firefox.json` holds the keys Firefox replaces or adds.

```bash
npm test
npm run typecheck
```

## Documentation

- [Install](docs/INSTALL.md) and [User Guide](docs/USER_GUIDE.md), including known limitations.
- [Publishing to the stores](docs/PUBLISHING.md) and [Privacy Policy](docs/PRIVACY.md).
- [Build & Packaging Guide](docs/BUILD_AND_PACKAGING.md) — Packaging pipeline, Chrome and Firefox builds, and distribution archives.
- [Architecture & Modernization Reference](docs/ARCHITECTURE.md) — DOM selectors, KaTeX math parsing, thinking blocks, and intermediate data schema.
- [Google Search AI Mode DOM Spec](docs/AI_MODE_DOM_SPEC.md) — Verified selectors and normalization rules for AI Mode sessions.
- [Security Notes](docs/SECURITY.md) — Manifest V3 permissions, threat model, and zero-telemetry design.

---

## License

GPL-3.0 — see [LICENSE](LICENSE).

Copyright © 2024–2026 Bill Sommers
