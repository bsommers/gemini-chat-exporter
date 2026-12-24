# Google Search AI Mode DOM Specification

This document describes the structural selectors and normalization rules used by `src/content/aiMode.ts` to extract Google Search AI Mode sessions without relying on obfuscated CSS class names.

## Supported URLs

URL classification lives in `src/shared/supportedUrls.ts`:

- `https://www.google.com/search?...&udm=50...` (and regional `google.*` TLDs)
- `https://www.google.com/webhp` and `https://www.google.com/`
- `https://share.google/aimode/...` (redirects to `www.google.com/search?...&udm=50...`)

Because Google Search AI Mode shares origins with standard Google Search, the extension uses `activeTab` + on-demand `chrome.scripting.executeScript` rather than adding broad `google.com` host permissions. Before enabling export, the content script verifies that an active conversation container exists in the DOM.

## Conversation Detection

| Check | Selector | Behavior |
|---|---|---|
| Active conversation | `[data-scope-id="turn"], [data-subtree="aimc"]` | `true` on active/shared AI Mode threads; `false` on `google.com/webhp` and classic SERPs |

## Title Resolution Priority

1. `[role="main"] h1` matching `/^AI Mode Conversation:\s*(.+)$/i`
2. `document.title` stripped of `/\s*[-|]\s*Google Search.*$/i` (ignoring empty or bare `"Google"`)
3. First user query text, truncated to 50 characters
4. Fallback: `"Google AI Mode"`

## Turn Structure & Normalization

### User Turns
- Scoped to descendants of `[data-scope-id="turn"]` outside `[data-subtree="aimc"]`.
- Text priority:
  1. `span[jsname="y5v2y"]` or `span[jsname="eFVkfb"]` (avoids `"CopiedCopyEdit"` button labels).
  2. `h2` matching `/^You said:\s*(.+)$/is`.
- User-uploaded images are scraped from a clone excluding `[data-subtree="aimc"]`, `button`, `[role="button"]`, and `[aria-hidden="true"]`.

### Model Turns
- Primary body container: `[data-container-id="main-col"]` inside `[data-subtree="aimc"]`.
- Normalization steps on a deep clone (live DOM is never mutated):
  1. Remove feedback/action footer (`[data-xid="Gd7Hsc"]`, plus fallback around `button[aria-label="Good response"]` / `[role="button"][aria-label="Good response"]`).
  2. Remove inline citation pills and chrome (`span[data-suuid]`, `div[data-suuid]`, `[data-ignore-copy="true"]`, `<button>`, `[aria-hidden="true"]`, and screen-reader `h3` starting with `AI Mode reply for`). **Do not** strip `<span role="button">` globally, because Google renders Knowledge Graph entity terms inside tables/prose (e.g., `Claude Code`) with that role.
  3. Remove `[Highlight start]` / `[Highlight end]` markers and unwrap `<mark>` elements.
  4. Convert `[role="heading"]` elements to semantic `<hN>` (mapping `aria-level="4"` to `<h3>`, clamped to `h2`–`h6`).
  5. Convert leaf prose `<div>` blocks (no block descendants) to `<p>` elements and drop empty filler `<div>` nodes.
  6. Run shared `scrapeCode`, `scrapeMath`, and `scrapeImages` helpers.

### Sources / Citations
- Collected from `[data-src-id]` cards inside `[data-subtree="aimc"]` outside `[data-container-id="main-col"]` (fallback: `li` elements outside `main-col` containing `http`/`https` links).
- Deduplicated by `href`.
- Title comes from `anchor[aria-label]` or the first non-snippet leaf text node; snippet comes from `[data-crb-snippet-text]`.
