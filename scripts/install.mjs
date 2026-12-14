// Cross-platform installer. See docs/INSTALL.md.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const target = process.argv[2] ?? 'all';
if (!['chrome', 'firefox', 'all'].includes(target)) fail('Usage: ./install.sh [chrome|firefox|all]');
if (Number(process.versions.node.split('.')[0]) < 20) fail(`Node.js 20 or later is required (found ${process.version}).`);

const installDir = path.resolve(process.env.GCE_INSTALL_DIR || path.join(os.homedir(), 'GeminiChatExporter'));
const windows = process.platform === 'win32';

function fail(message) {
  console.error(message);
  process.exit(1);
}

function run(command, args) {
  // npm and npx are .cmd files on Windows, which need a shell to launch.
  execFileSync(command, args, { stdio: 'inherit', shell: windows && command !== 'git' });
}

/** Copy a build to a stable folder, so rebuilding or moving the repo doesn't break a loaded extension. */
function publish(browser) {
  const dest = path.join(installDir, browser);
  if (fs.existsSync(dest) && !fs.existsSync(path.join(dest, 'manifest.json'))) {
    fail(`${dest} exists and is not an extension folder; not overwriting it.`);
  }
  fs.rmSync(dest, { recursive: true, force: true });
  fs.cpSync(path.join('dist', browser), dest, { recursive: true });
  return dest;
}

function installChrome() {
  const dest = publish('chrome');
  console.log(`
Chrome: files are in ${dest}
  First time:  open chrome://extensions, turn on Developer mode,
               click "Load unpacked" and choose that folder.
  Updating:    click the reload arrow on the extension's card.`);
}

function installFirefox() {
  const dest = publish('firefox');
  if (!process.env.WEB_EXT_API_KEY || !process.env.WEB_EXT_API_SECRET) {
    console.log(`
Firefox: files are in ${dest}
  Temporary install (removed when Firefox restarts):
    open about:debugging#/runtime/this-firefox, click "Load Temporary Add-on"
    and choose ${path.join(dest, 'manifest.json')}
  For a permanent install, set WEB_EXT_API_KEY and WEB_EXT_API_SECRET and
  run this again. See docs/INSTALL.md.`);
    return;
  }

  // Mozilla needs the source of bundled add-ons, and it must match the build.
  const dirty = execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8' }).trim();
  if (dirty) fail('Commit or stash your changes before signing: the uploaded source must match the build.');
  const source = path.join('dist', 'source.zip');
  run('git', ['archive', '--format=zip', `--output=${source}`, 'HEAD']);

  const signedDir = path.join(installDir, 'firefox-signed');
  fs.rmSync(signedDir, { recursive: true, force: true });
  run('npx', ['--yes', 'web-ext@10', 'sign', '--channel', 'unlisted', '--source-dir', 'dist/firefox',
    '--artifacts-dir', signedDir, '--upload-source-code', source]);

  const xpi = fs.readdirSync(signedDir).find((file) => file.endsWith('.xpi'));
  if (!xpi) fail('Signing finished without producing an .xpi file.');
  console.log(`
Firefox: signed add-on is ${path.join(signedDir, xpi)}
  Drag that file onto a Firefox window and click "Add".`);
}

run('npm', ['ci']);
run('npm', ['run', 'build']);
if (target !== 'firefox') installChrome();
if (target !== 'chrome') installFirefox();
