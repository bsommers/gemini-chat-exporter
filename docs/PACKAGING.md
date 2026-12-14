# Extension Packaging & Publishing Guide

## 1. Overview & Packaging Philosophy

A core requirement of `gemini-chat-exporter` is strict separation of concerns:
- **`src/` (Development Source):** TypeScript source code, unit tests, and tooling configurations.
- **`dist/` (Distribution Output):** The unpacked extensions, in `dist/chrome/` and `dist/firefox/`. It contains **only** production-ready assets (`manifest.json`, bundled `.js`, `.html`, `.css`, and `icons/`). It contains zero source files (`.ts`), zero test files, zero configs (`vite.config.ts`, `package.json`), and zero `node_modules`.
- **`dist/*.zip` (Store Artifacts):** One archive per browser, from `npm run package`.

---

## 2. Build, Load, and Package

See [BUILD_AND_PACKAGING.md](BUILD_AND_PACKAGING.md).

---

## 3. Chrome Web Store Submission Checklist

- [ ] `manifest_version` is set to `3`.
- [ ] Name, description, and version in `manifest.json` match `CHROMEWEBSTORE.md`.
- [ ] All icon files (`16x16`, `48x48`, `128x128`) exist and are valid PNG images.
- [ ] No `eval()`, inline scripts, or remote code execution present in any file.
- [ ] Permissions (`downloads`, `scripting`, `activeTab`) are each justified in `CHROMEWEBSTORE.md`.
- [ ] Host permissions are strictly restricted to `https://gemini.google.com/*`.
- [ ] The ZIP archive contains only root files from `dist/chrome/` (manifest.json at archive root).
