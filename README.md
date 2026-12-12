# Antigravity Code Editor Plugin (`v1.1.0`)

A built-in multi-tab code editor plugin (**MCP App**) for **Google Antigravity 2.x** that lets you browse folders, search files, view Git diffs, and edit code manually right inside Antigravity — without switching to an external IDE.

Antigravity 2.x's native file preview tab is read-only. This plugin adds a full **CodeMirror 6** editor directly into Antigravity's **Auxiliary Side Pane** (`+` → **Editor**) and **Left Sidebar** (**Plugins → Editor**) with zero external runtime dependencies.

## Screenshots

### Dark Theme (TypeScript, Explorer & Changed Files)
![Code Editor — Dark Theme](docs/screenshots/editor-dark.png)

### Light Theme (Ruby Syntax Highlighting)
![Code Editor — Light Theme](docs/screenshots/editor-light.png)

### Quick Open (`⌘P`) & Direct Path Paste
![Code Editor — Quick Open](docs/screenshots/quick-open.png)

## Features

- **CodeMirror 6 editor** with syntax highlighting for 70+ popular languages and file formats — including JavaScript/TypeScript (JSX/TSX), Python, Ruby, Elixir, Rust, Go, C/C++, C#, Java, Kotlin, Swift, Dart, PHP, HTML/ERB/HEEx/Vue, CSS/SCSS/Sass/Less, JSON, YAML, TOML, XML/SVG, SQL, GraphQL, Markdown (GFM + fenced code blocks), Shell/Bash, PowerShell, Dockerfile, Makefile/Justfile, Terraform/HCL, Zig, Nix, Prisma, Protobuf, Diff, LaTeX, Lua, Haskell, Erlang, Clojure, and more — plus shebang detection and a clickable status-bar language picker
- **Multi-tab editing** with per-tab undo/redo history, cursor position, and scroll state
- **Adaptive Antigravity theming** — syncs automatically with Antigravity's light/dark mode and host CSS variables
- **Explorer sidebar (`⌘B`)** with lazy-expanding folders, Git status badges (`M`/`U`/`A`/`D`), Changed Files section, create/rename/delete actions, and a **Switch Folder** browser for any directory on disk
- **Fast search & navigation**:
  - `⌘P` — Quick Open fuzzy file finder, plus direct path paste (`/full/path`, `~/path`, or `/path:line`, even outside your current workspace)
  - `⌘⇧F` — Search text across the workspace
  - `⌘F` — Find & Replace inside the current file
- **Git Diff viewer** comparing your current buffer (including unsaved edits) against `HEAD`
- **Live disk sync**: unmodified tabs auto-reload when an Antigravity agent edits a file on disk; dirty tabs display a conflict banner with **Reload from Disk** or **Overwrite Disk**
- **Chat integration (side pane)**: **Attach** selected lines or the active file to your next prompt, or **Ask** the agent directly
- **Zero runtime dependencies**: runs on stock Python 3 stdlib (`/usr/bin/python3`) with a pre-bundled self-contained UI (`ui/app.html`)

## Installation

Clone this repository into your Antigravity plugins directory:

```bash
git clone https://github.com/mpakus/ag-editor-plugin.git ~/.gemini/config/plugins/code-editor
```

Antigravity automatically discovers plugins in `~/.gemini/config/plugins/` without requiring a restart.

> **Note:** `mcp_config.json` uses `/usr/bin/python3` so it works reliably on macOS and standard Linux setups without depending on shell `PATH`. If your Python 3 binary is located elsewhere, update `"command"` in `mcp_config.json`.

## Usage

- **Side Pane (next to chat):** Click **`+`** in the right-hand Auxiliary Pane and choose **Editor**.
- **Full-Page view:** Click **Editor** in the left sidebar under **Plugins**.
- **From Chat:** Ask the agent, e.g. *"Open `README.md` in the Code Editor"*, then click the pop-out icon on the `open_editor` tool call card.
- **Editing a file already open in Antigravity's read-only viewer:** Click **`⋮` → Copy Path** in the read-only tab, switch to **Editor**, press **`⌘P`**, paste (`⌘V`), and hit **Enter**.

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
