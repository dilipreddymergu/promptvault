# PromptVault — AI Prompt Manager

A Chrome Extension for saving, organizing, and instantly inserting AI prompts into ChatGPT, Claude, Gemini, Perplexity, DeepSeek, and Grok — with one click.

## Features

- **Prompt Library** — Store unlimited prompts with titles, categories, tags, and descriptions
- **One-Click Insert** — Directly injects text into any supported AI chat input
- **Dynamic Variables** — Use `{{variable_name}}` placeholders; a fill-in form appears automatically before insertion
- **Smart Search** — Real-time fuzzy search across titles, content, and tags
- **Category Tabs** — Built-in categories: Coding, Writing, Marketing, Data, Image Gen, Custom — plus create your own
- **Favorites** — Star prompts for quick access
- **Usage Tracking** — See how many times each prompt has been used
- **Import / Export** — Back up and share your vault as JSON
- **10 Starter Prompts** — Pre-loaded with practical prompts across all categories
- **100% Local** — All data stored in `chrome.storage.local` — no account, no backend, no external requests

## Supported AI Sites

| Site | URL |
|------|-----|
| ChatGPT | chatgpt.com / chat.openai.com |
| Claude | claude.ai |
| Gemini | gemini.google.com |
| Perplexity | www.perplexity.ai |
| DeepSeek | chat.deepseek.com |
| Grok | grok.com |

## Installation (Developer Mode)

1. Clone or download this repository
2. Open Chrome and navigate to `chrome://extensions`
3. Enable **Developer mode** (top-right toggle)
4. Click **Load unpacked**
5. Select the `promptvault/` folder
6. The PromptVault icon will appear in your toolbar

## Loading to Chrome Web Store

1. Zip the contents of the `promptvault/` folder (not the folder itself — zip the files inside)
2. Go to the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole)
3. Click **New Item**, upload the zip, fill in store listing details, and submit for review

## File Structure

```
promptvault/
├── manifest.json         # Extension manifest (MV3)
├── popup.html            # 420×560 popup UI
├── popup.css             # Complete design system & styles
├── popup.js              # Full popup logic (search, modals, actions)
├── background.js         # Service worker (install seeding, message routing)
├── content.js            # Text injection engine for AI sites
├── starter-prompts.js    # 10 pre-loaded starter prompts
├── utils.js              # Shared utility functions
├── generate_icons.py     # Icon generator script (stdlib only)
├── icons/
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
└── README.md
```

## Using Variables

In any prompt body, wrap placeholder names in double curly braces:

```
Review this {{language}} code for bugs:

{{code}}
```

When you click **Insert** or **Copy**, a fill-in modal appears with a labelled input for each variable. Fill them in and click **Insert Prompt** — the final text is inserted into the AI chat automatically.

## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `Escape` | Close any open modal |
| `Ctrl/Cmd + Enter` | Submit the active modal (save prompt / insert) |
| `Tab / Shift+Tab` | Navigate within modals (focus-trapped) |

## Import / Export Format

Export produces a JSON file with this structure:

```json
{
  "version": "1.0.0",
  "exportedAt": "2026-03-24T12:00:00.000Z",
  "prompts": [ ... ],
  "categories": [ ... ]
}
```

Import merges incoming prompts with your existing vault, skipping any duplicates (matched by `id`).

## Data Schema

```json
{
  "id": "uuid-v4-string",
  "title": "Code Review",
  "category": "Coding",
  "body": "Review this {{language}} code...",
  "tags": ["review", "quality"],
  "isFavorite": false,
  "usageCount": 3,
  "createdAt": 1711300000000,
  "updatedAt": 1711300000000
}
```

## Tech Stack

- Vanilla JS (ES2020, `'use strict'`, no frameworks)
- CSS custom properties (no preprocessor)
- Chrome Extension Manifest V3
- `chrome.storage.local` for persistence
- No external CDNs, no eval(), no inline event handlers

## Regenerating Icons

```bash
python generate_icons.py
```

Requires only Python 3.x stdlib (no pip packages needed).

## License

MIT
