# Publishing to the Extension Stores

Store rules change; check the linked pages when you submit.

## Before submitting

- [ ] Fix or clearly disclose the [known limitations](USER_GUIDE.md#known-limitations).
- [ ] Try every export format on real chats in both browsers.
- [ ] Choose a name that doesn't suggest Google made it. "Chat Exporter for Gemini" is safer than "Gemini Chat Exporter" ([Chrome policy](https://developer.chrome.com/docs/webstore/program-policies/impersonation-and-intellectual-property)). Change it in `src/manifest.json`.
- [ ] Take at least one 1280x800 screenshot, using a chat with nothing private in it.
- [ ] Use [PRIVACY.md](PRIVACY.md)'s GitHub URL as the privacy policy link.
- [ ] Raise `version` in `src/manifest.json` for every upload.

## Firefox (addons.mozilla.org)

Free.

1. Run `npm ci && npm run package`.
2. Sign in to the [Developer Hub](https://addons.mozilla.org/developers/) and submit a new add-on.
3. Choose **On this site** for a public listing, or **On your own** for a signed file you distribute yourself.
4. Upload `dist/gemini-chat-exporter-firefox-vX.Y.Z.zip`.
5. Upload the source, because the code is bundled ([rules](https://extensionworkshop.com/documentation/publish/source-code-submission/)): `git archive --format=zip -o dist/source.zip HEAD`.
6. In the notes to reviewers, give the build steps below and your OS, Node and npm versions. Their rebuild must match your upload exactly.
   ```bash
   npm ci
   npm run build     # output: dist/firefox/
   ```
7. Add the listing text, screenshots, license (GPL-3.0) and privacy policy.

## Chrome Web Store

1. [Register](https://developer.chrome.com/docs/webstore/register) as a developer. There is a one-time fee (US$5 at the time of writing). Turn on 2-Step Verification for the Google account. The developer email can't be changed later.
2. Run `npm ci && npm run package`.
3. In the [Developer Dashboard](https://chrome.google.com/webstore/devconsole), add a new item and upload `dist/gemini-chat-exporter-chrome-vX.Y.Z.zip`.
4. Fill in the listing, permission justifications and data-use answers from [CHROMEWEBSTORE.md](../CHROMEWEBSTORE.md).
5. Choose visibility. **Unlisted** gives a normal one-click install and automatic updates to anyone with the link, without appearing in search.
6. Submit for review.
