# Installing Gemini Chat Exporter

You need [Node.js](https://nodejs.org) 20 or later, Git, and Chrome or Firefox 140 or later.

```bash
git clone https://github.com/bsommers/gemini-chat-exporter
cd gemini-chat-exporter
./install.sh            # or: ./install.sh chrome, ./install.sh firefox
```

On Windows, run `node scripts/install.mjs` instead of `./install.sh`.

The script installs dependencies, builds, and copies the extension to `GeminiChatExporter/` in your home folder. Set `GCE_INSTALL_DIR` to use another folder. A browser won't let a script add an unpublished extension for you, so you finish with a few clicks.

## Chrome

1. Open `chrome://extensions`.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and choose `GeminiChatExporter/chrome`.
4. Pin the extension from the puzzle-piece menu.

It stays installed across restarts. Keep the folder where it is.

## Firefox

### Temporary install

Open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on** and choose `GeminiChatExporter/firefox/manifest.json`. Firefox removes it when it restarts.

### Permanent install

Release and Beta Firefox only keep add-ons that Mozilla has signed. You can have your own copy signed for free, without listing it publicly:

1. Create a [Mozilla account](https://addons.mozilla.org) and generate [API credentials](https://addons.mozilla.org/developers/addon/api/key/).
2. In a terminal:
   ```bash
   export WEB_EXT_API_KEY='your JWT issuer'
   export WEB_EXT_API_SECRET='your JWT secret'
   ./install.sh firefox
   ```
3. Drag the signed `.xpi` it reports onto a Firefox window and click **Add**.

Keep the secret out of files you commit. Signing uploads the build and the committed source to Mozilla, so your working tree must be clean. Mozilla signs each version number only once: to sign again after a change, raise `version` in `src/manifest.json`.

The `.xpi` can be given to other people, who install it without any of these tools. It doesn't update itself.

## Updating

```bash
git pull
./install.sh
```

Then reload the extension in Chrome, or install the newly signed `.xpi` in Firefox.

## Uninstalling

Remove the extension from `chrome://extensions` or `about:addons`, then delete the `GeminiChatExporter` folder.
