# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [v1.3.0] - 2026-12-27

### Added
- **Download Full-Size Images button**: Sequentially triggers Gemini's own `...` → **Download** menu action (`generated-image-overflow-menu` → `mat-mdc-menu-panel`) for each generated image in the active chat.
- **Prompt-based filenames**: Renames downloaded full-size images (Chrome/Chromium) using the preceding `user-query` prompt slug (falling back to `<img alt>`, then `gemini-image`), numbering duplicate stems (`-1`, `-2`, …) and preserving the original file extension.

### Changed
- Upgraded devDependencies (`vitest` `^5.1.2`, `jsdom` `^31.3.0`), ran `npm audit fix` (0 vulnerabilities), approved `esbuild` install scripts, and set Vite `chunkSizeWarningLimit: 600` for the single-file popup bundle.

## [v1.2.2] - 2026-12-26

### Changed
- Published separate Chrome and Firefox ZIPs on GitHub. Extension behavior is unchanged from v1.2.1.

## [v1.2.1] - 2026-12-23

### Fixed
- **Markdown export with images now reliably bundles `.zip` archives:** Added a shared image fetch and validation helper (`src/shared/imageFetch.ts`) that retries with `credentials: 'omit'` after `credentials: 'include'` fails (fixing CORS errors on `Access-Control-Allow-Origin: *` CDNs), rejects non-image HTTP 200 responses (e.g., sign-in pages), sniffs magic bytes for `application/octet-stream` responses, and supports `data-src`/`srcset` and canvas fallbacks. Expanded `host_permissions` with Google image CDN hosts (`*.usercontent.google.com`, `*.gstatic.com`, `*.ggpht.com`), collected model-turn images rendered outside `.markdown`, added `avif`/`bmp` extension mapping, and handled non-base64 `data:` image URIs and prefixed placeholder URLs in Markdown ZIP export.

## [v1.2.0] - 2026-12-23

### Added
- **Google Search AI Mode export support**: Export live Google Search AI Mode sessions (`google.com/search`, `google.com/webhp`) and `share.google/aimode/*` links using `activeTab` and on-demand script injection without adding broad `google.com` host permissions. Includes source-aware branding across all exporters and `docs/AI_MODE_DOM_SPEC.md`.
- Firefox 140+ build (`dist/firefox`), alongside Chrome (`dist/chrome`).
- `npm run package` writes a zip for each browser.
- `install.sh` installer, with optional Firefox signing.
- Install, user, publishing and privacy guides in `docs/`.

### Changed
- `src/` is now the only copy of the extension; the older root JavaScript and vendored libraries are removed.
- JSON export now includes `source`, citations, and embedded image data.

### Fixed
- Auto-scroll to load the full Gemini chat history before exporting.
- Collect uploaded user images across turns and download images blocked by page CORS using popup host permissions (`lh3.google.com`, `*.googleusercontent.com`).
- Strip Gemini's hidden screen-reader prompt prefix so user prompts are not duplicated.
- Markdown export now saves images (as a ZIP with an `images/` folder), including uploaded ones.
- JSON export and Copy to Clipboard, missing from the `src/` popup, are back.
- Download object URLs are no longer revoked as soon as the download starts.

## [v1.1.0] - 2026-10-01

### Added
- **TypeScript & Vite Build Pipeline**: Automated multi-entry build pipeline compiling background service workers, content scripts, and popup UI into optimized IIFE bundles.
- **Modular Scraper Architecture**:
  - Deep reasoning and thinking trace extraction (`<thought-box>`) with duration metadata.
  - KaTeX LaTeX mathematical formula parsing for inline `$formula$` and block `$$formula$$`.
  - Code block normalization with language tags and Python execution outputs.
  - Multimodal user attachment scraping (uploaded images and documents).
  - Grounding cards, citations, and source references.
  - Concurrent session-credentialed image fetching and base64 encoding.
- **Exporters**:
  - Markdown exporter with Turndown, GFM tables, and math formatting.
  - Microsoft Word (`.docx`) exporter with proportional image scaling.
  - Single standalone HTML exporter with embedded base64 assets and dark mode support.
  - HTML + Images linked ZIP archive exporter (`JSZip`).
  - Structured JSON data exporter.
  - One-click "Copy to Clipboard" action in popup UI.
- **Security & Privacy**:
  - Defense-in-depth HTML sanitization with `DOMPurify`.
  - Zero external network requests or telemetry.
  - Least-privilege Manifest V3 permissions.
- **Comprehensive Automated Test Suite**: 116 unit and integration test cases across scrapers, exporters, sanitizers, and popup controllers using Vitest and JSDOM.

### Changed
- Modernized extension architecture from legacy scripts to modular TypeScript.
- Enhanced popup UI with responsive feedback, format triggers, and title detection.

### Fixed
- Fixed KaTeX delimiter formatting in Markdown exports.
- Resolved nested list duplication and image bounding calculation in DOCX generator.
- Prevented reasoning summary text duplication in thinking block outputs.
