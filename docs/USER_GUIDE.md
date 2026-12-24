# User Guide

Install the extension first: see [INSTALL.md](INSTALL.md).

## Export a chat

1. Open a conversation on [gemini.google.com](https://gemini.google.com) or a Google Search AI Mode thread (`google.com` AI Mode or a `share.google/aimode/...` link).
2. Click the **Gemini Exporter** toolbar icon.
3. Choose a format. The file is saved to your downloads folder, named after the chat.

On Gemini, the exporter first scrolls up to load the whole chat, which can take a while on a long one. On Google Search AI Mode, it extracts the open thread directly using `activeTab` (no persistent `google.com` host permission is requested). Keep the popup open until it finishes.

| Choose | You get | Good for |
|---|---|---|
| Markdown | `.md`, or a `.zip` with an `images/` folder if the chat has images | Notes apps and Git repositories |
| Word Document | `.docx` | Editing and sharing |
| Single Webpage | `.html` | One file that opens in any browser |
| Webpage + Images | `.zip` | A page with its images as separate files |
| JSON | `.json` | Scripts and backups, including image data |
| Copy to Clipboard | Markdown text | Pasting somewhere else |

## Known limitations

Check an export before you rely on it, especially before deleting the original chat.

- **Long chats:** the exporter scrolls to load older turns. If the start is still missing, scroll to the top yourself and export again.
- **Copy to Clipboard:** copies text only; images appear as web links or a "not saved" note.
- **Math:** formulas may not come through correctly.
- **Video, audio and uploaded files:** not downloaded.
- **Code:** stays inside the document; it isn't saved as separate files.

Gemini changes its page layout without notice, which can break any of the formats.

## Troubleshooting

| Problem | Try |
|---|---|
| Buttons are greyed out | Open an active Gemini chat or AI Mode conversation (not the `google.com/webhp` start page), then reopen the popup |
| "No chat content found" | Open a conversation, not the start page, and reload the tab |
| Nothing happens in Firefox | In `about:addons`, open the extension's **Permissions** tab and allow `gemini.google.com` |
| Extension vanished from Firefox | It was a temporary install; see [INSTALL.md](INSTALL.md#permanent-install) |

To report a bug, open an [issue](https://github.com/bsommers/gemini-chat-exporter/issues). Remove anything private from samples first.
