---
name: code-editor
description: Open the interactive Code Editor UI inside Antigravity's side pane so the user can browse and manually edit workspace files without an external IDE. Use when the user asks to open a file in the editor, edit a file manually, or launch the built-in editor.
---

# Code Editor

Use the `open_editor` MCP tool (from the `code-editor` plugin) whenever the user wants to open or manually edit a file inside Antigravity.

- Call `open_editor` with `{}` to open the workspace explorer and restore previous tabs.
- Call `open_editor` with `{"path": "/abs/or/relative/path", "line": 42}` to jump straight to a specific file and optional 1-based line number.
- The user can also open **Editor** anytime from the side pane `+` menu or from the left sidebar for a full-page view.
