// Derives dist/firefox from the Chrome build: same bundles, patched manifest.
import fs from 'node:fs';

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

fs.rmSync('dist/firefox', { recursive: true, force: true });
fs.cpSync('dist/chrome', 'dist/firefox', { recursive: true });

// Top-level keys in the override replace the base ones outright, so Firefox
// gets background.scripts in place of background.service_worker.
const manifest = { ...readJson('dist/chrome/manifest.json'), ...readJson('src/manifest.firefox.json') };
fs.writeFileSync('dist/firefox/manifest.json', `${JSON.stringify(manifest, null, 2)}\n`);
