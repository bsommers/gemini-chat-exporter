# Build, Packaging, and Distribution Guide

## Commands

```bash
npm install
npm test            # Vitest suite, including build verification
npm run typecheck
npm run build       # dist/chrome/ and dist/firefox/
npm run package     # build, then zip each browser's folder
```

## Output

```
dist/
├── chrome/      manifest.json, background.js, content.js, popup.{html,css,js}, icons/
├── firefox/     the same files, with a patched manifest.json
├── gemini-chat-exporter-chrome-vX.Y.Z.zip
└── gemini-chat-exporter-firefox-vX.Y.Z.zip
```

Vite bundles each entry point, with its dependencies, from `src/` into `dist/chrome/`. `scripts/build-firefox.mjs` copies that folder and applies `src/manifest.firefox.json`, which swaps the service worker for `background.scripts`, adds the Gecko extension ID and data-collection declaration, and adds `clipboardWrite`.

## Loading the extension

- **Chrome:** `chrome://extensions` → Developer mode → Load unpacked → `dist/chrome`.
- **Firefox 140+:** `about:debugging#/runtime/this-firefox` → Load Temporary Add-on → `dist/firefox/manifest.json`.
