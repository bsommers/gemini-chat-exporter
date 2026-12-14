# User Guide

Install the extension first: see [INSTALL.md](INSTALL.md).

## Export a chat

1. Open a conversation on [gemini.google.com](https://gemini.google.com).
2. Scroll up until the start of the conversation has loaded.
3. Click the **Gemini Exporter** toolbar icon.
4. Choose a format. The file is saved to your downloads folder, named after the chat.

| Choose | You get | Good for |
|---|---|---|
| Markdown | `.md` | Notes apps and Git repositories |
| Word Document | `.docx` | Editing and sharing |
| Single Webpage | `.html` | One file that opens in any browser |
| Webpage + Images | `.zip` | A page with its images as separate files |
| JSON | `.json` | Scripts and backups, including image data |
| Copy to Clipboard | Markdown text | Pasting somewhere else |

## Known limitations

Check an export before you rely on it, especially before deleting the original chat.

- **Long chats:** only the part loaded on the page is exported.
- **Images you uploaded:** missing from Markdown, Word and both webpage formats.
- **Images in Markdown:** the file links to images that aren't saved. Use Webpage + Images if you need them.
- **Math:** formulas may not come through correctly.
- **Video, audio and uploaded files:** not downloaded.
- **Code:** stays inside the document; it isn't saved as separate files.

Gemini changes its page layout without notice, which can break any of the formats.

## Troubleshooting

| Problem | Try |
|---|---|
| Buttons are greyed out | Make the Gemini tab the active tab, then reopen the popup |
| "No chat content found" | Open a conversation, not the start page, and reload the tab |
| Nothing happens in Firefox | In `about:addons`, open the extension's **Permissions** tab and allow `gemini.google.com` |
| Extension vanished from Firefox | It was a temporary install; see [INSTALL.md](INSTALL.md#permanent-install) |

To report a bug, open an [issue](https://github.com/bsommers/gemini-chat-exporter/issues). Remove anything private from samples first.
