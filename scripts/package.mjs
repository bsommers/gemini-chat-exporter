// Zips the built extension for each browser. Run via `npm run package`.
import fs from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';

const { version } = JSON.parse(fs.readFileSync('dist/chrome/manifest.json', 'utf8'));

for (const browser of ['chrome', 'firefox']) {
  const root = path.join('dist', browser);
  const zip = new JSZip();
  for (const entry of fs.readdirSync(root, { recursive: true })) {
    const file = path.join(root, entry);
    if (fs.statSync(file).isFile()) zip.file(entry.split(path.sep).join('/'), fs.readFileSync(file));
  }
  const out = `dist/gemini-chat-exporter-${browser}-v${version}.zip`;
  fs.writeFileSync(out, await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }));
  console.log(`Created ${out}`);
}
