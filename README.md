# Antigravity Code Editor Plugin

A built-in multi-tab code editor plugin (**MCP App**) for **Google Antigravity 2.x** that lets you browse folders, search files, view Git diffs, and edit code manually right inside Antigravity — without switching to an external IDE.

## Features

- **CodeMirror 6 editor** with syntax highlighting for Ruby, JavaScript/TypeScript (JSX/TSX), JSON, YAML, HTML/ERB, CSS/SCSS, Markdown, Python, SQL, XML/SVG, and Shell
- **Multi-tab editing** with per-tab undo/redo history, cursor position, and scroll state
- **Adaptive Antigravity theming** (syncs automatically with light/dark mode and host CSS variables)
- **Explorer sidebar (`⌘B`)** with lazy-expanding folders, Git status badges (`M`/`U`/`A`/`D`), Changed Files section, create/rename/delete actions, and a **Switch Folder** browser
- **Fast search & navigation**:
  - `⌘P` — Quick Open fuzzy file finder (also accepts any pasted `/full/path`, `~/path`, or `/path:line`)
  - `⌘⇧F` — Search text across the workspace
  - `⌘F` — Find & Replace inside the current file
- **Git Diff viewer** comparing your current buffer (including unsaved edits) against `HEAD`
- **Live disk sync**: unmodified tabs auto-reload when an Antigravity agent modifies a file on disk; dirty tabs show a conflict banner with **Reload from Disk** or **Overwrite Disk**
- **Chat integration (side pane)**: **Attach** selected lines or the current file to your next message, or **Ask** the agent directly
- **Zero runtime dependencies**: runs on standard Python 3 stdlib (`/usr/bin/python3`) with a pre-bundled self-contained UI (`ui/app.html`)

## Installation

Clone this repository into your Antigravity plugins directory:

```bash
git clone https://github.com/<your-username>/ag-editor-plugin.git ~/.gemini/config/plugins/code-editor
```

Antigravity automatically discovers plugins in `~/.gemini/config/plugins/` without requiring a restart.

> **Note:** `mcp_config.json` uses `/usr/bin/python3` so it works reliably on macOS and standard Linux setups without depending on shell `PATH`. If your Python 3 binary is elsewhere, update `"command"` in `mcp_config.json`.

## Usage

- **Side Pane (next to chat):** Click **`+`** in the right-hand Auxiliary Pane and select **Editor**.
- **Full-Page view:** Click **Editor** in the left sidebar under **Plugins**.
- **From Chat:** Ask the agent, e.g. *"Open `README.md` in the Code Editor"*.

### Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `⌘S` / `Ctrl+S` | Save current file |
| `⌘⌥S` / `Ctrl+Alt+S` | Save all modified tabs |
| `⌘P` / `Ctrl+P` | Quick Open file (or paste `/abs/path[:line]`) |
| `⌘⇧F` / `Ctrl+Shift+F` | Search text across workspace |
| `⌘F` / `Ctrl+F` | Find & Replace in current file |
| `⌘B` / `Ctrl+B` | Toggle Explorer sidebar |
| `Tab` / `Shift+Tab` | Indent / dedent |
| `⌘/` / `Ctrl+/` | Toggle line comment |

## Development (Rebuilding the UI)

`ui/app.html` is pre-built and committed so end users don't need Node.js. If you modify the frontend under `web/src/`:

```bash
cd web
npm install
python3 build.py
```

`web/build.py` bundles `web/src/main.ts`, `web/src/styles.css`, and `web/src/template.html` into the single self-contained `ui/app.html`.

## License

MIT License — Copyright (c) 2026 [Renat "MpaK" Ibragimov](https://aomega.co). Free to use, modify, and distribute.
