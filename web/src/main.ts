/* Copyright (c) 2026 Renat "MpaK" Ibragimov (https://aomega.co) - MIT License */
import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from "@modelcontextprotocol/ext-apps";
import { basicSetup, EditorView } from "codemirror";
import { Compartment, EditorState } from "@codemirror/state";
import { keymap } from "@codemirror/view";
import { indentWithTab } from "@codemirror/commands";
import { gotoLine } from "@codemirror/search";
import {
  HighlightStyle,
  syntaxHighlighting,
} from "@codemirror/language";
import { tags as t } from "@lezer/highlight";
import {
  getLanguageExtension,
  getLanguageLabel,
  LANGUAGE_LIST,
} from "./languages";

type TreeEntry = {
  name: string;
  path: string;
  kind: "dir" | "file";
  size: number;
  mtimeMs: number;
};

type GitInfo = {
  isGit: boolean;
  gitRoot: string;
  branch: string;
  files: Record<string, string>;
};

type FileTab = {
  path: string;
  name: string;
  language: string;
  mtimeMs: number;
  size: number;
  readOnly: boolean;
  isBinary: boolean;
  tooLarge: boolean;
  message?: string;
  dirty: boolean;
  diskConflict: boolean;
  savedContent: string;
  editorState: EditorState;
  scrollTop: number;
};

const lightHighlight = HighlightStyle.define([
  { tag: [t.keyword, t.operatorKeyword, t.modifier], color: "#cf222e", fontWeight: "500" },
  { tag: [t.string, t.special(t.string), t.regexp, t.attributeValue], color: "#0a3069" },
  { tag: [t.escape], color: "#116329", fontWeight: "500" },
  { tag: [t.number, t.bool, t.null, t.atom, t.unit, t.color, t.constant(t.variableName)], color: "#0550ae" },
  { tag: [t.comment, t.lineComment, t.blockComment, t.docComment], color: "#6e7781", fontStyle: "italic" },
  {
    tag: [
      t.function(t.variableName),
      t.function(t.definition(t.variableName)),
      t.function(t.propertyName),
      t.function(t.definition(t.propertyName)),
      t.macroName,
    ],
    color: "#8250df",
  },
  { tag: [t.className, t.typeName, t.namespace, t.tagName], color: "#116329" },
  { tag: [t.meta, t.annotation, t.processingInstruction, t.labelName], color: "#953800" },
  { tag: [t.propertyName, t.attributeName, t.self, t.special(t.variableName)], color: "#0550ae" },
  { tag: [t.variableName, t.definition(t.variableName)], color: "#1f2328" },
  { tag: [t.operator, t.punctuation], color: "#57606a" },
  { tag: [t.heading], color: "#0550ae", fontWeight: "700" },
  { tag: [t.strong], fontWeight: "700" },
  { tag: [t.emphasis], fontStyle: "italic" },
  { tag: [t.strikethrough], textDecoration: "line-through" },
  { tag: [t.link, t.url], color: "#0969da", textDecoration: "underline" },
  { tag: [t.monospace], color: "#0a3069" },
  { tag: [t.quote], color: "#6e7781", fontStyle: "italic" },
  { tag: [t.inserted], color: "#116329", backgroundColor: "rgba(22, 163, 74, 0.12)" },
  { tag: [t.deleted], color: "#cf222e", backgroundColor: "rgba(220, 38, 38, 0.12)" },
  { tag: [t.changed], color: "#953800", backgroundColor: "rgba(217, 119, 6, 0.12)" },
  { tag: [t.invalid], color: "#cf222e", textDecoration: "underline wavy" },
]);

const darkHighlight = HighlightStyle.define([
  { tag: [t.keyword, t.operatorKeyword, t.modifier], color: "#ff7b72", fontWeight: "500" },
  { tag: [t.string, t.special(t.string), t.regexp, t.attributeValue], color: "#a5d6ff" },
  { tag: [t.escape], color: "#7ee787", fontWeight: "500" },
  { tag: [t.number, t.bool, t.null, t.atom, t.unit, t.color, t.constant(t.variableName)], color: "#79c0ff" },
  { tag: [t.comment, t.lineComment, t.blockComment, t.docComment], color: "#8b949e", fontStyle: "italic" },
  {
    tag: [
      t.function(t.variableName),
      t.function(t.definition(t.variableName)),
      t.function(t.propertyName),
      t.function(t.definition(t.propertyName)),
      t.macroName,
    ],
    color: "#d2a8ff",
  },
  { tag: [t.className, t.typeName, t.namespace, t.tagName], color: "#7ee787" },
  { tag: [t.meta, t.annotation, t.processingInstruction, t.labelName], color: "#ffa657" },
  { tag: [t.propertyName, t.attributeName, t.self, t.special(t.variableName)], color: "#79c0ff" },
  { tag: [t.variableName, t.definition(t.variableName)], color: "#e6edf3" },
  { tag: [t.operator, t.punctuation], color: "#c9d1d9" },
  { tag: [t.heading], color: "#79c0ff", fontWeight: "700" },
  { tag: [t.strong], fontWeight: "700" },
  { tag: [t.emphasis], fontStyle: "italic" },
  { tag: [t.strikethrough], textDecoration: "line-through" },
  { tag: [t.link, t.url], color: "#58a6ff", textDecoration: "underline" },
  { tag: [t.monospace], color: "#a5d6ff" },
  { tag: [t.quote], color: "#8b949e", fontStyle: "italic" },
  { tag: [t.inserted], color: "#7ee787", backgroundColor: "rgba(74, 222, 128, 0.14)" },
  { tag: [t.deleted], color: "#ff7b72", backgroundColor: "rgba(248, 113, 113, 0.14)" },
  { tag: [t.changed], color: "#ffa657", backgroundColor: "rgba(251, 191, 36, 0.14)" },
  { tag: [t.invalid], color: "#ff7b72", textDecoration: "underline wavy" },
]);

const themeCompartment = new Compartment();
const languageCompartment = new Compartment();
let currentTheme: "light" | "dark" = "light";

const app = new App({ name: "Code Editor", version: "1.1.0" }, {});

// State
let workspace = "";
let workspaceName = "";
let recentWorkspaces: string[] = [];
let gitInfo: GitInfo = { isGit: false, gitRoot: "", branch: "", files: {} };
const dirCache = new Map<string, TreeEntry[]>();
const expandedDirs = new Set<string>();
let selectedTreeDir = "";
let treeFilter = "";
let sidebarCollapsed = window.innerWidth < 560;
let autoSaveEnabled = false;
let autoSaveTimer: number | null = null;
let bootReceived = false;
let canMessage = false;
let canUpdateContext = false;

const tabs = new Map<string, FileTab>();
const tabOrder: string[] = [];
let activeTabPath = "";
let editorView: EditorView | null = null;
let toastTimer: number | null = null;
let syncInFlight = false;

// DOM helpers
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

function parseToolResult(res: any): any {
  if (!res) return {};
  if (res.structuredContent && typeof res.structuredContent === "object") {
    return res.structuredContent;
  }
  const text = res.content?.find((c: any) => c.type === "text")?.text;
  if (text) {
    try {
      return JSON.parse(text);
    } catch {
      return { text };
    }
  }
  return {};
}

async function callBackend(name: string, args: Record<string, unknown> = {}): Promise<any> {
  const res = await app.callServerTool({ name, arguments: args });
  const data = parseToolResult(res);
  if (res.isError) {
    throw new Error(data.error || data.text || `Tool ${name} failed`);
  }
  return data;
}

function showToast(msg: string, isError = false, ms = 2600) {
  const el = $("status-toast");
  el.textContent = msg;
  el.className = isError ? "toast error" : "toast";
  if (toastTimer) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    el.textContent = "";
  }, ms);
}

function relPath(fullPath: string): string {
  if (!workspace) return fullPath;
  const prefix = workspace.endsWith("/") ? workspace : workspace + "/";
  return fullPath.startsWith(prefix) ? fullPath.slice(prefix.length) : fullPath;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function applyTheme(theme: "light" | "dark") {
  currentTheme = theme;
  applyDocumentTheme(theme);
  const ext = syntaxHighlighting(theme === "dark" ? darkHighlight : lightHighlight);
  if (editorView) {
    editorView.dispatch({ effects: themeCompartment.reconfigure(ext) });
  }
  // Reconfigure inactive tab states lazily on switch (we apply in activateTab)
}

function makeEditorState(tab: Omit<FileTab, "editorState">, content: string): EditorState {
  const isDark = currentTheme === "dark";
  return EditorState.create({
    doc: content,
    extensions: [
      basicSetup,
      keymap.of([indentWithTab]),
      languageCompartment.of(getLanguageExtension(tab.language)),
      themeCompartment.of(syntaxHighlighting(isDark ? darkHighlight : lightHighlight)),
      EditorState.readOnly.of(tab.readOnly),
      EditorView.updateListener.of((update) => {
        const cur = tabs.get(activeTabPath);
        if (!cur || cur.path !== tab.path) return;
        if (update.docChanged) {
          const text = update.state.doc.toString();
          const nowDirty = text !== cur.savedContent;
          if (cur.dirty !== nowDirty) {
            cur.dirty = nowDirty;
            renderTabs();
            updateToolbarButtons();
          }
          if (autoSaveEnabled && nowDirty && !cur.readOnly && !cur.diskConflict) {
            if (autoSaveTimer) window.clearTimeout(autoSaveTimer);
            autoSaveTimer = window.setTimeout(() => {
              void saveFile(cur.path);
            }, 1200);
          }
        }
        if (update.selectionSet || update.docChanged) {
          updateStatusBar();
        }
      }),
    ],
  });
}

function ensureEditorView() {
  if (editorView) return;
  const mount = $("editor-mount");
  editorView = new EditorView({
    state: EditorState.create({ doc: "" }),
    parent: mount,
  });
}

function persistSession() {
  if (!workspace) return;
  void callBackend("app_save_session", {
    workspace,
    openTabs: tabOrder,
    activeTab: activeTabPath,
  }).catch(() => {});
}

async function openFile(filePath: string, jumpLine?: number, preloaded?: any) {
  try {
    let tab = tabs.get(filePath);
    if (!tab) {
      const info = preloaded && !preloaded.deferredLoad ? preloaded : await callBackend("app_read_file", { path: filePath });
      const baseTab: Omit<FileTab, "editorState"> = {
        path: info.path,
        name: info.name,
        language: info.language || "plaintext",
        mtimeMs: info.mtimeMs || 0,
        size: info.size || 0,
        readOnly: Boolean(info.readOnly || info.isBinary || info.tooLarge),
        isBinary: Boolean(info.isBinary),
        tooLarge: Boolean(info.tooLarge),
        message: info.message,
        dirty: false,
        diskConflict: false,
        savedContent: info.content || "",
        scrollTop: 0,
      };
      tab = {
        ...baseTab,
        editorState: makeEditorState(baseTab, info.content || ""),
      };
      tabs.set(info.path, tab);
      if (!tabOrder.includes(info.path)) {
        tabOrder.push(info.path);
      }
      filePath = info.path;
    }

    activateTab(filePath, jumpLine);
    persistSession();
  } catch (err: any) {
    showToast(`Open failed: ${err?.message || err}`, true, 4000);
  }
}

function activateTab(filePath: string, jumpLine?: number) {
  // Save current tab state & scroll position
  if (activeTabPath && editorView) {
    const prev = tabs.get(activeTabPath);
    if (prev) {
      prev.editorState = editorView.state;
      prev.scrollTop = editorView.scrollDOM.scrollTop;
    }
  }

  activeTabPath = filePath;
  const tab = tabs.get(filePath);

  if (!tab) {
    $("empty-state").classList.remove("hidden");
    $("breadcrumb-path").textContent = workspace || "";
    $("conflict-banner").classList.add("hidden");
    renderTabs();
    renderTree();
    updateToolbarButtons();
    updateStatusBar();
    return;
  }

  $("empty-state").classList.add("hidden");
  ensureEditorView();
  editorView!.setState(tab.editorState);
  // Ensure theme compartment matches current theme
  const ext = syntaxHighlighting(currentTheme === "dark" ? darkHighlight : lightHighlight);
  editorView!.dispatch({ effects: themeCompartment.reconfigure(ext) });

  if (jumpLine && jumpLine > 0) {
    const lineCount = editorView!.state.doc.lines;
    const targetLine = Math.min(jumpLine, lineCount);
    const lineObj = editorView!.state.doc.line(targetLine);
    editorView!.dispatch({
      selection: { anchor: lineObj.from },
      effects: EditorView.scrollIntoView(lineObj.from, { y: "center" }),
    });
    editorView!.focus();
  } else {
    requestAnimationFrame(() => {
      if (editorView) editorView.scrollDOM.scrollTop = tab.scrollTop;
    });
  }

  $("breadcrumb-path").textContent = relPath(tab.path);
  updateBanner();
  renderTabs();
  renderTree();
  updateToolbarButtons();
  updateStatusBar();
}

function closeTab(filePath: string) {
  const tab = tabs.get(filePath);
  if (!tab) return;
  if (tab.dirty) {
    const ok = window.confirm(`"${tab.name}" has unsaved changes. Close without saving?`);
    if (!ok) return;
  }
  const idx = tabOrder.indexOf(filePath);
  if (idx !== -1) tabOrder.splice(idx, 1);
  tabs.delete(filePath);

  if (activeTabPath === filePath) {
    const nextPath = tabOrder[Math.min(idx, tabOrder.length - 1)] || "";
    activeTabPath = "";
    activateTab(nextPath);
  } else {
    renderTabs();
    updateToolbarButtons();
  }
  persistSession();
}

async function saveFile(filePath: string, force = false): Promise<boolean> {
  const tab = tabs.get(filePath);
  if (!tab || tab.readOnly) return false;
  if (activeTabPath === filePath && editorView) {
    tab.editorState = editorView.state;
  }
  const content = tab.editorState.doc.toString();
  try {
    const res = await callBackend("app_write_file", {
      path: tab.path,
      content,
      expectedMtimeMs: tab.mtimeMs,
      force,
    });
    if (res.conflict) {
      tab.diskConflict = true;
      updateBanner();
      showToast("Conflict: file changed on disk", true, 4000);
      return false;
    }
    tab.mtimeMs = res.mtimeMs;
    tab.size = res.size;
    tab.savedContent = content;
    tab.dirty = false;
    tab.diskConflict = false;
    updateBanner();
    renderTabs();
    updateToolbarButtons();
    updateStatusBar();
    showToast(`Saved ${tab.name}`);
    void refreshGitStatus();
    return true;
  } catch (err: any) {
    showToast(`Save failed: ${err?.message || err}`, true, 4000);
    return false;
  }
}

async function saveAllFiles() {
  let count = 0;
  for (const p of tabOrder) {
    const t = tabs.get(p);
    if (t && t.dirty && !t.readOnly) {
      const ok = await saveFile(p);
      if (ok) count++;
    }
  }
  if (count > 0) showToast(`Saved ${count} file${count > 1 ? "s" : ""}`);
}

async function reloadTabFromDisk(filePath: string, silent = false) {
  const tab = tabs.get(filePath);
  if (!tab) return;
  try {
    const info = await callBackend("app_read_file", { path: filePath });
    const prevScroll = activeTabPath === filePath && editorView ? editorView.scrollDOM.scrollTop : tab.scrollTop;
    const prevPos = activeTabPath === filePath && editorView ? editorView.state.selection.main.head : 0;

    tab.mtimeMs = info.mtimeMs;
    tab.size = info.size;
    tab.savedContent = info.content || "";
    tab.dirty = false;
    tab.diskConflict = false;
    tab.readOnly = Boolean(info.readOnly || info.isBinary || info.tooLarge);
    tab.message = info.message;

    const newState = makeEditorState(tab, info.content || "");
    const clampedPos = Math.min(prevPos, newState.doc.length);
    tab.editorState = newState.update({ selection: { anchor: clampedPos } }).state;
    tab.scrollTop = prevScroll;

    if (activeTabPath === filePath && editorView) {
      editorView.setState(tab.editorState);
      requestAnimationFrame(() => {
        if (editorView) editorView.scrollDOM.scrollTop = prevScroll;
      });
    }
    updateBanner();
    renderTabs();
    updateToolbarButtons();
    updateStatusBar();
    showToast(silent ? `↻ Synced ${tab.name} from disk` : `Reloaded ${tab.name}`);
  } catch (err: any) {
    if (!silent) showToast(`Reload failed: ${err?.message || err}`, true, 4000);
  }
}

async function checkExternalDiskChanges() {
  if (syncInFlight || tabOrder.length === 0) return;
  syncInFlight = true;
  try {
    const res = await callBackend("app_check_mtimes", { paths: tabOrder });
    const files = res.files || {};
    for (const p of tabOrder) {
      const tab = tabs.get(p);
      const st = files[p];
      if (!tab || !st || !st.exists) continue;
      if (Math.abs(st.mtimeMs - tab.mtimeMs) > 5) {
        if (!tab.dirty) {
          await reloadTabFromDisk(p, true);
        } else if (!tab.diskConflict) {
          tab.diskConflict = true;
          if (activeTabPath === p) updateBanner();
        }
      }
    }
  } catch {
    // Ignore transient polling errors
  } finally {
    syncInFlight = false;
  }
}

function updateBanner() {
  const banner = $("conflict-banner");
  const tab = tabs.get(activeTabPath);
  if (!tab) {
    banner.classList.add("hidden");
    return;
  }
  if (tab.diskConflict) {
    $("banner-text").textContent = "This file changed on disk while you had unsaved edits.";
    $("banner-reload").style.display = "";
    $("banner-overwrite").style.display = "";
    banner.classList.remove("hidden");
  } else if (tab.message) {
    $("banner-text").textContent = tab.message;
    $("banner-reload").style.display = "none";
    $("banner-overwrite").style.display = "none";
    banner.classList.remove("hidden");
  } else {
    banner.classList.add("hidden");
  }
}

function updateToolbarButtons() {
  const tab = tabs.get(activeTabPath);
  const saveBtn = $("btn-save") as HTMLButtonElement;
  const diffBtn = $("btn-diff") as HTMLButtonElement;
  const attachBtn = $("btn-attach") as HTMLButtonElement;
  const askBtn = $("btn-ask") as HTMLButtonElement;

  const canSave = Boolean(tab && tab.dirty && !tab.readOnly);
  saveBtn.disabled = !canSave;
  saveBtn.className = canSave ? "btn btn-primary" : "btn btn-subtle";

  diffBtn.disabled = !tab || !gitInfo.isGit;
  attachBtn.style.display = canUpdateContext ? "" : "none";
  attachBtn.disabled = !tab;
  askBtn.style.display = canMessage ? "" : "none";
  askBtn.disabled = !tab;

  const autoBtn = $("btn-autosave");
  autoBtn.className = autoSaveEnabled ? "btn btn-active hide-narrow" : "btn hide-narrow";
  autoBtn.textContent = autoSaveEnabled ? "Auto-save: ON" : "Auto-save";
}

function updateStatusBar() {
  const tab = tabs.get(activeTabPath);
  if (!tab || !editorView) {
    $("status-pos").textContent = "";
    $("status-lang").textContent = "";
    $("status-size").textContent = "";
    $("status-dirty").textContent = "";
    return;
  }
  const sel = editorView.state.selection.main;
  const line = editorView.state.doc.lineAt(sel.head);
  const col = sel.head - line.from + 1;
  const selLen = Math.abs(sel.to - sel.from);
  $("status-pos").textContent = selLen > 0
    ? `Ln ${line.number}, Col ${col} (${selLen} selected)`
    : `Ln ${line.number}, Col ${col}`;
  $("status-lang").textContent = getLanguageLabel(tab.language);
  $("status-size").textContent = formatBytes(tab.size);
  $("status-dirty").textContent = tab.readOnly
    ? "Read-only"
    : tab.dirty
    ? "● Unsaved"
    : "Saved";
}

function renderTabs() {
  const bar = $("tabs-bar");
  bar.innerHTML = "";
  for (const p of tabOrder) {
    const tab = tabs.get(p);
    if (!tab) continue;
    const el = document.createElement("div");
    el.className = p === activeTabPath ? "tab-item active" : "tab-item";
    el.title = tab.path;
    el.addEventListener("click", () => activateTab(p));
    el.addEventListener("auxclick", (ev) => {
      if (ev.button === 1) closeTab(p);
    });

    if (tab.dirty) {
      const dot = document.createElement("span");
      dot.className = "tab-dirty-dot";
      el.appendChild(dot);
    }

    const label = document.createElement("span");
    label.textContent = tab.name;
    el.appendChild(label);

    const gCode = gitInfo.files[p];
    if (gCode) {
      const badge = document.createElement("span");
      badge.className = `git-badge git-${gCode}`;
      badge.textContent = gCode;
      el.appendChild(badge);
    }

    const closeBtn = document.createElement("button");
    closeBtn.className = "tab-close";
    closeBtn.textContent = "×";
    closeBtn.title = "Close tab";
    closeBtn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      closeTab(p);
    });
    el.appendChild(closeBtn);
    bar.appendChild(el);
  }
}

async function toggleDir(dirPath: string) {
  selectedTreeDir = dirPath;
  if (expandedDirs.has(dirPath)) {
    expandedDirs.delete(dirPath);
    renderTree();
    return;
  }
  expandedDirs.add(dirPath);
  if (!dirCache.has(dirPath)) {
    try {
      const res = await callBackend("app_list_dir", { dirPath });
      dirCache.set(dirPath, res.entries || []);
    } catch (err: any) {
      showToast(`List dir failed: ${err?.message || err}`, true);
    }
  }
  renderTree();
}

function fileIcon(name: string, kind: "dir" | "file", expanded: boolean): string {
  if (kind === "dir") return expanded ? "▾" : "▸";
  return "";
}

function renderTree() {
  const container = $("tree-container");
  container.innerHTML = "";
  const filterLow = treeFilter.trim().toLowerCase();

  // Modified files quick section
  const modifiedEntries = Object.entries(gitInfo.files || {})
    .filter(([fp]) => !filterLow || relPath(fp).toLowerCase().includes(filterLow))
    .slice(0, 30);

  if (modifiedEntries.length > 0) {
    const sec = document.createElement("div");
    sec.className = "section-label";
    sec.innerHTML = `<span>Changed Files (${modifiedEntries.length})</span>`;
    container.appendChild(sec);

    for (const [fp, code] of modifiedEntries) {
      const row = document.createElement("div");
      row.className = fp === activeTabPath ? "tree-row active" : "tree-row";
      row.style.paddingLeft = "12px";
      row.title = relPath(fp);
      row.addEventListener("click", () => {
        if (code !== "D") void openFile(fp);
      });

      const nameEl = document.createElement("span");
      nameEl.className = "tree-name";
      nameEl.textContent = relPath(fp);
      row.appendChild(nameEl);

      const badge = document.createElement("span");
      badge.className = `git-badge git-${code}`;
      badge.textContent = code;
      row.appendChild(badge);

      container.appendChild(row);
    }

    const sec2 = document.createElement("div");
    sec2.className = "section-label";
    sec2.innerHTML = `<span>Files</span>`;
    container.appendChild(sec2);
  }

  const rootEntries = dirCache.get(workspace) || [];

  const renderList = (entries: TreeEntry[], depth: number) => {
    for (const entry of entries) {
      const isDir = entry.kind === "dir";
      const isExpanded = isDir && expandedDirs.has(entry.path);
      if (filterLow && !isDir && !entry.name.toLowerCase().includes(filterLow)) {
        continue;
      }

      const row = document.createElement("div");
      row.className = entry.path === activeTabPath ? "tree-row active" : "tree-row";
      row.style.paddingLeft = `${8 + depth * 14}px`;
      row.title = entry.path;

      const chev = document.createElement("span");
      chev.className = "tree-chevron";
      chev.textContent = fileIcon(entry.name, entry.kind, isExpanded);
      row.appendChild(chev);

      const nameEl = document.createElement("span");
      nameEl.className = "tree-name";
      nameEl.textContent = entry.name;
      row.appendChild(nameEl);

      const gCode = gitInfo.files[entry.path];
      if (gCode) {
        const badge = document.createElement("span");
        badge.className = `git-badge git-${gCode}`;
        badge.textContent = gCode;
        row.appendChild(badge);
      }

      const actions = document.createElement("span");
      actions.className = "tree-actions";

      if (isDir) {
        const newFileBtn = document.createElement("button");
        newFileBtn.className = "tree-action-btn";
        newFileBtn.textContent = "+";
        newFileBtn.title = "New file in folder";
        newFileBtn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          void promptCreateEntry(entry.path, "file");
        });
        actions.appendChild(newFileBtn);
      }

      const renameBtn = document.createElement("button");
      renameBtn.className = "tree-action-btn";
      renameBtn.textContent = "✎";
      renameBtn.title = "Rename";
      renameBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        void promptRenameEntry(entry);
      });
      actions.appendChild(renameBtn);

      const delBtn = document.createElement("button");
      delBtn.className = "tree-action-btn";
      delBtn.textContent = "⌫";
      delBtn.title = "Delete";
      delBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        void promptDeleteEntry(entry);
      });
      actions.appendChild(delBtn);

      row.appendChild(actions);

      row.addEventListener("click", () => {
        if (isDir) {
          void toggleDir(entry.path);
        } else {
          selectedTreeDir = entry.path.slice(0, entry.path.lastIndexOf("/")) || workspace;
          void openFile(entry.path);
          if (window.innerWidth < 560) setSidebarCollapsed(true);
        }
      });

      container.appendChild(row);
      if (isExpanded) {
        const children = dirCache.get(entry.path) || [];
        renderList(children, depth + 1);
      }
    }
  };

  renderList(rootEntries, 0);
}

async function refreshDir(dirPath: string) {
  try {
    const res = await callBackend("app_list_dir", { dirPath });
    dirCache.set(dirPath, res.entries || []);
    renderTree();
  } catch (err: any) {
    showToast(`Refresh failed: ${err?.message || err}`, true);
  }
}

async function refreshGitStatus() {
  if (!workspace) return;
  try {
    gitInfo = await callBackend("app_git_status", { workspace });
    const br = $("branch-badge");
    br.textContent = gitInfo.branch ? `⎇ ${gitInfo.branch}` : "";
    br.style.display = gitInfo.branch ? "" : "none";
    renderTree();
    renderTabs();
    updateToolbarButtons();
  } catch {
    // Ignore git errors
  }
}

async function promptCreateEntry(parentDir: string, kind: "file" | "dir") {
  const label = kind === "dir" ? "folder" : "file";
  const relParent = relPath(parentDir);
  const name = window.prompt(`New ${label} inside ${relParent || workspaceName}:`);
  if (!name || !name.trim()) return;
  try {
    const res = await callBackend("app_create_entry", {
      parentDir,
      name: name.trim(),
      kind,
    });
    expandedDirs.add(parentDir);
    await refreshDir(parentDir);
    await refreshGitStatus();
    if (kind === "file" && res.path) {
      await openFile(res.path);
    }
    showToast(`Created ${res.name}`);
  } catch (err: any) {
    showToast(`Create failed: ${err?.message || err}`, true, 4000);
  }
}

async function promptRenameEntry(entry: TreeEntry) {
  const next = window.prompt(`Rename "${entry.name}" to:`, entry.name);
  if (!next || next.trim() === entry.name) return;
  try {
    const res = await callBackend("app_rename_entry", {
      oldPath: entry.path,
      newNameOrPath: next.trim(),
    });
    // Update open tab if renamed
    const existing = tabs.get(entry.path);
    if (existing) {
      tabs.delete(entry.path);
      existing.path = res.newPath;
      existing.name = res.name;
      if (res.language && res.language !== existing.language) {
        existing.language = res.language;
        const langExt = getLanguageExtension(res.language);
        if (activeTabPath === entry.path && editorView) {
          editorView.dispatch({ effects: languageCompartment.reconfigure(langExt) });
          existing.editorState = editorView.state;
        } else {
          existing.editorState = existing.editorState.update({
            effects: languageCompartment.reconfigure(langExt),
          }).state;
        }
      }
      tabs.set(res.newPath, existing);
      const idx = tabOrder.indexOf(entry.path);
      if (idx !== -1) tabOrder[idx] = res.newPath;
      if (activeTabPath === entry.path) {
        activeTabPath = res.newPath;
        $("breadcrumb-path").textContent = relPath(res.newPath);
        updateStatusBar();
      }
      renderTabs();
      persistSession();
    }
    const parent = entry.path.slice(0, entry.path.lastIndexOf("/")) || workspace;
    await refreshDir(parent);
    await refreshGitStatus();
    showToast(`Renamed to ${res.name}`);
  } catch (err: any) {
    showToast(`Rename failed: ${err?.message || err}`, true, 4000);
  }
}

async function promptDeleteEntry(entry: TreeEntry) {
  const ok = window.confirm(`Delete ${entry.kind === "dir" ? "folder" : "file"} "${entry.name}"? This cannot be undone.`);
  if (!ok) return;
  try {
    await callBackend("app_delete_entry", { path: entry.path });
    if (tabs.has(entry.path)) {
      const t = tabs.get(entry.path)!;
      t.dirty = false;
      closeTab(entry.path);
    }
    const parent = entry.path.slice(0, entry.path.lastIndexOf("/")) || workspace;
    await refreshDir(parent);
    await refreshGitStatus();
    showToast(`Deleted ${entry.name}`);
  } catch (err: any) {
    showToast(`Delete failed: ${err?.message || err}`, true, 4000);
  }
}

function setSidebarCollapsed(collapsed: boolean) {
  sidebarCollapsed = collapsed;
  $("sidebar").classList.toggle("collapsed", collapsed);
  $("resizer").style.display = collapsed ? "none" : "";
}

async function applyBootstrap(data: any) {
  if (!data || !data.workspace) return;
  const switchingWorkspace = workspace && workspace !== data.workspace;
  workspace = data.workspace;
  workspaceName = data.workspaceName || workspace.split("/").pop() || workspace;
  recentWorkspaces = data.recentWorkspaces || [];
  selectedTreeDir = workspace;
  gitInfo = data.git || { isGit: false, gitRoot: "", branch: "", files: {} };

  if (switchingWorkspace) {
    tabs.clear();
    tabOrder.length = 0;
    activeTabPath = "";
    dirCache.clear();
    expandedDirs.clear();
  }

  dirCache.set(workspace, data.tree || []);
  $("workspace-label").textContent = workspaceName;
  const br = $("branch-badge");
  br.textContent = gitInfo.branch ? `⎇ ${gitInfo.branch}` : "";
  br.style.display = gitInfo.branch ? "" : "none";

  renderTree();
  updateToolbarButtons();

  // Open requested focusFile first, else restore session tabs
  if (data.focusFile) {
    await openFile(data.focusFile.path, data.focusLine || undefined, data.focusFile);
  } else if (data.session?.openTabs?.length && tabOrder.length === 0) {
    const toOpen: string[] = data.session.openTabs;
    const targetActive = data.session.activeTab || toOpen[0];
    for (const fp of toOpen.slice(0, 8)) {
      if (fp === targetActive) continue;
      await openFile(fp);
    }
    if (targetActive) {
      await openFile(targetActive);
    }
  } else if (!activeTabPath) {
    activateTab("");
  }
}

// --- Modals ---

function closeAllModals() {
  $("modal-quickopen").classList.add("hidden");
  $("modal-grep").classList.add("hidden");
  $("modal-folder").classList.add("hidden");
  $("modal-diff").classList.add("hidden");
  $("modal-ask").classList.add("hidden");
  $("modal-lang").classList.add("hidden");
}

// Language Mode Picker
let langItems = LANGUAGE_LIST;
let langSelected = 0;

function setActiveTabLanguage(langId: string) {
  const tab = tabs.get(activeTabPath);
  if (!tab || !editorView) return;
  tab.language = langId;
  editorView.dispatch({
    effects: languageCompartment.reconfigure(getLanguageExtension(langId)),
  });
  tab.editorState = editorView.state;
  updateStatusBar();
  showToast(`Language: ${getLanguageLabel(langId)}`);
}

function openLangModal() {
  const tab = tabs.get(activeTabPath);
  if (!tab) return;
  closeAllModals();
  $("modal-lang").classList.remove("hidden");
  const inp = $("lang-input") as HTMLInputElement;
  inp.value = "";
  filterLangList("");
  const currentIdx = langItems.findIndex((item) => item.id === tab.language);
  if (currentIdx !== -1) langSelected = currentIdx;
  renderLangList();
  inp.focus();
}

function filterLangList(query: string) {
  const q = query.trim().toLowerCase();
  if (!q) {
    langItems = LANGUAGE_LIST;
  } else {
    langItems = LANGUAGE_LIST.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.id.includes(q) ||
        (item.aliases || []).some((a) => a.toLowerCase().includes(q))
    );
  }
  langSelected = 0;
  renderLangList();
}

function renderLangList() {
  const list = $("lang-list");
  list.innerHTML = "";
  const activeLang = tabs.get(activeTabPath)?.language || "";
  if (langItems.length === 0) {
    list.innerHTML = `<div style="padding:14px;color:var(--fg-2);text-align:center;">No matching language</div>`;
    return;
  }
  langItems.forEach((item, idx) => {
    const row = document.createElement("div");
    row.className = idx === langSelected ? "modal-item selected" : "modal-item";
    const activeMark = item.id === activeLang ? " ✓" : "";
    row.innerHTML = `<div class="modal-item-main"><div class="modal-item-title"></div></div><span class="modal-item-sub"></span>`;
    (row.querySelector(".modal-item-title") as HTMLElement).textContent = `${item.label}${activeMark}`;
    (row.querySelector(".modal-item-sub") as HTMLElement).textContent = item.id;
    row.addEventListener("click", () => {
      closeAllModals();
      setActiveTabLanguage(item.id);
    });
    list.appendChild(row);
  });
  const selEl = list.children[langSelected] as HTMLElement | undefined;
  selEl?.scrollIntoView({ block: "nearest" });
}

// Quick Open (Cmd+P)
let quickItems: any[] = [];
let quickSelected = 0;
let quickDebounce: number | null = null;

function openQuickOpen() {
  closeAllModals();
  $("modal-quickopen").classList.remove("hidden");
  const inp = $("quickopen-input") as HTMLInputElement;
  inp.value = "";
  inp.focus();
  void runQuickOpen("");
}

async function runQuickOpen(query: string) {
  if (!workspace) return;
  const trimmed = query.trim();
  let directItem: any = null;
  if (trimmed) {
    let clean = trimmed.replace(/^file:\/\//, "");
    let lineNo: number | undefined;
    const lineMatch = /^(.*?):(\d+)$/.exec(clean);
    if (lineMatch) {
      clean = lineMatch[1];
      lineNo = parseInt(lineMatch[2], 10);
    }
    if (clean.startsWith("/") || clean.startsWith("~/")) {
      const name = clean.split("/").pop() || clean;
      directItem = {
        name: `Open path: ${name}${lineNo ? `:${lineNo}` : ""}`,
        relPath: clean,
        path: clean,
        line: lineNo,
      };
    }
  }
  try {
    const res = await callBackend("app_search_files", { workspace, query: trimmed, limit: 60 });
    quickItems = directItem ? [directItem, ...(res.items || [])] : (res.items || []);
    quickSelected = 0;
    renderQuickOpenList();
  } catch (err: any) {
    quickItems = directItem ? [directItem] : [];
    quickSelected = 0;
    if (directItem) renderQuickOpenList();
    else $("quickopen-list").innerHTML = `<div class="modal-item">${err?.message || err}</div>`;
  }
}

function renderQuickOpenList() {
  const list = $("quickopen-list");
  list.innerHTML = "";
  if (quickItems.length === 0) {
    list.innerHTML = `<div style="padding:14px;color:var(--fg-2);text-align:center;">No matching files</div>`;
    return;
  }
  quickItems.forEach((item, idx) => {
    const row = document.createElement("div");
    row.className = idx === quickSelected ? "modal-item selected" : "modal-item";
    row.innerHTML = `<div class="modal-item-main"><div class="modal-item-title"></div><div class="modal-item-sub"></div></div>`;
    (row.querySelector(".modal-item-title") as HTMLElement).textContent = item.name;
    (row.querySelector(".modal-item-sub") as HTMLElement).textContent = item.relPath;
    row.addEventListener("click", () => {
      closeAllModals();
      void openFile(item.path, item.line);
    });
    list.appendChild(row);
  });
}

// Search in Files (Cmd+Shift+F)
function openGrepModal() {
  closeAllModals();
  $("modal-grep").classList.remove("hidden");
  const inp = $("grep-input") as HTMLInputElement;
  inp.focus();
  inp.select();
}

async function runGrepSearch() {
  const query = ($("grep-input") as HTMLInputElement).value.trim();
  const list = $("grep-list");
  if (!query || !workspace) {
    list.innerHTML = "";
    return;
  }
  list.innerHTML = `<div style="padding:14px;color:var(--fg-2);text-align:center;">Searching…</div>`;
  try {
    const res = await callBackend("app_search_text", { workspace, query, limit: 80 });
    const matches = res.matches || [];
    list.innerHTML = "";
    if (matches.length === 0) {
      list.innerHTML = `<div style="padding:14px;color:var(--fg-2);text-align:center;">No matches for "${query}"</div>`;
      return;
    }
    for (const m of matches) {
      const row = document.createElement("div");
      row.className = "modal-item";
      row.innerHTML = `<div class="modal-item-main"><div class="modal-item-title"></div><div class="modal-item-sub"></div></div>`;
      (row.querySelector(".modal-item-title") as HTMLElement).textContent = `${m.relPath}:${m.line}`;
      (row.querySelector(".modal-item-sub") as HTMLElement).textContent = m.preview;
      row.addEventListener("click", () => {
        closeAllModals();
        void openFile(m.path, m.line);
      });
      list.appendChild(row);
    }
  } catch (err: any) {
    list.innerHTML = `<div style="padding:14px;color:var(--danger);">${err?.message || err}</div>`;
  }
}

// Folder Switcher Modal
let browsingDir = "";

async function openFolderModal(targetPath?: string) {
  closeAllModals();
  $("modal-folder").classList.remove("hidden");
  await loadFolderBrowser(targetPath || workspace);
}

async function loadFolderBrowser(path: string) {
  try {
    const res = await callBackend("app_browse_dirs", { path });
    browsingDir = res.current;
    ($("folder-input") as HTMLInputElement).value = browsingDir;
    const list = $("folder-list");
    list.innerHTML = "";

    // Recent workspaces
    if (res.recentWorkspaces?.length) {
      const lbl = document.createElement("div");
      lbl.className = "section-label";
      lbl.textContent = "Recent Workspaces";
      list.appendChild(lbl);
      for (const rw of res.recentWorkspaces) {
        const row = document.createElement("div");
        row.className = "modal-item";
        row.innerHTML = `<div class="modal-item-main"><div class="modal-item-title"></div><div class="modal-item-sub"></div></div>`;
        (row.querySelector(".modal-item-title") as HTMLElement).textContent = rw.split("/").pop() || rw;
        (row.querySelector(".modal-item-sub") as HTMLElement).textContent = rw;
        row.addEventListener("click", () => void switchWorkspace(rw));
        list.appendChild(row);
      }
    }

    const lbl2 = document.createElement("div");
    lbl2.className = "section-label";
    lbl2.textContent = `Folders in ${browsingDir}`;
    list.appendChild(lbl2);

    if (res.parent && res.parent !== browsingDir) {
      const up = document.createElement("div");
      up.className = "modal-item";
      up.innerHTML = `<div class="modal-item-main"><div class="modal-item-title">.. (Parent folder)</div></div>`;
      up.addEventListener("click", () => void loadFolderBrowser(res.parent));
      list.appendChild(up);
    }

    for (const d of res.dirs || []) {
      const row = document.createElement("div");
      row.className = "modal-item";
      row.innerHTML = `<div class="modal-item-main"><div class="modal-item-title"></div></div><button class="btn btn-subtle" style="height:22px;font-size:11px;">Open</button>`;
      (row.querySelector(".modal-item-title") as HTMLElement).textContent = `📁 ${d.name}`;
      row.addEventListener("click", () => void loadFolderBrowser(d.path));
      (row.querySelector("button") as HTMLButtonElement).addEventListener("click", (ev) => {
        ev.stopPropagation();
        void switchWorkspace(d.path);
      });
      list.appendChild(row);
    }
  } catch (err: any) {
    showToast(`Browse failed: ${err?.message || err}`, true);
  }
}

async function switchWorkspace(nextPath: string) {
  const hasDirty = Array.from(tabs.values()).some((t) => t.dirty);
  if (hasDirty && !window.confirm("You have unsaved changes. Switch workspace anyway?")) {
    return;
  }
  closeAllModals();
  try {
    const boot = await callBackend("app_get_bootstrap", { workspace: nextPath });
    await applyBootstrap(boot);
    showToast(`Switched to ${workspaceName}`);
  } catch (err: any) {
    showToast(`Switch failed: ${err?.message || err}`, true, 4000);
  }
}

// Diff Modal
async function openDiffModal() {
  const tab = tabs.get(activeTabPath);
  if (!tab) return;
  closeAllModals();
  $("modal-diff").classList.remove("hidden");
  $("diff-title").textContent = `Git Diff — ${relPath(tab.path)}`;
  const pre = $("diff-content");
  pre.textContent = "Loading diff…";
  try {
    const content = editorView ? editorView.state.doc.toString() : tab.editorState.doc.toString();
    const res = await callBackend("app_git_diff", { path: tab.path, currentContent: content });
    pre.innerHTML = "";
    for (const line of String(res.diff || "").split("\n")) {
      const span = document.createElement("span");
      if (line.startsWith("+") && !line.startsWith("+++")) span.className = "diff-add";
      else if (line.startsWith("-") && !line.startsWith("---")) span.className = "diff-del";
      else if (line.startsWith("@@")) span.className = "diff-hunk";
      span.textContent = line + "\n";
      pre.appendChild(span);
    }
  } catch (err: any) {
    pre.textContent = `Diff failed: ${err?.message || err}`;
  }
}

// Attach to Chat / Ask Agent
function getSelectionContext() {
  const tab = tabs.get(activeTabPath);
  if (!tab || !editorView) return null;
  const sel = editorView.state.selection.main;
  const hasSel = sel.from !== sel.to;
  const startLine = editorView.state.doc.lineAt(sel.from).number;
  const endLine = editorView.state.doc.lineAt(sel.to).number;
  const snippet = hasSel
    ? editorView.state.sliceDoc(sel.from, sel.to)
    : editorView.state.doc.toString().slice(0, 12000);
  const rp = relPath(tab.path);
  const label = hasSel ? `${tab.name}:${startLine}-${endLine}` : tab.name;
  const header = hasSel
    ? `File: ${tab.path} (lines ${startLine}-${endLine})`
    : `File: ${tab.path} (${rp})`;
  return { label, text: `${header}\n\`\`\`${tab.language}\n${snippet}\n\`\`\`` };
}

async function attachToChat() {
  const ctx = getSelectionContext();
  if (!ctx || !canUpdateContext) return;
  try {
    await app.updateModelContext({
      content: [
        {
          type: "text",
          text: ctx.text,
          _meta: { "com.google.antigravity/ui": { label: ctx.label } },
        } as any,
      ],
    });
    showToast(`Attached ${ctx.label} to next chat message`);
  } catch (err: any) {
    showToast(`Attach failed: ${err?.message || err}`, true);
  }
}

function openAskModal() {
  const ctx = getSelectionContext();
  if (!ctx || !canMessage) return;
  closeAllModals();
  $("modal-ask").classList.remove("hidden");
  $("ask-context-label").textContent = `Context: ${ctx.label}`;
  const inp = $("ask-input") as HTMLInputElement;
  inp.value = "";
  inp.focus();
}

async function submitAskAgent() {
  const ctx = getSelectionContext();
  const prompt = ($("ask-input") as HTMLInputElement).value.trim();
  if (!ctx || !prompt || !canMessage) return;
  closeAllModals();
  try {
    await app.sendMessage({
      role: "user",
      content: [{ type: "text", text: `${prompt}\n\n${ctx.text}` }],
    });
    showToast("Sent to agent");
  } catch (err: any) {
    showToast(`Send failed: ${err?.message || err}`, true);
  }
}

// Wire DOM events
function wireUI() {
  $("btn-toggle-sidebar").addEventListener("click", () => setSidebarCollapsed(!sidebarCollapsed));
  $("btn-workspace").addEventListener("click", () => void openFolderModal());
  $("btn-quickopen").addEventListener("click", () => openQuickOpen());
  $("btn-grep").addEventListener("click", () => openGrepModal());
  $("btn-diff").addEventListener("click", () => void openDiffModal());
  $("btn-save").addEventListener("click", () => {
    if (activeTabPath) void saveFile(activeTabPath);
  });
  $("btn-autosave").addEventListener("click", () => {
    autoSaveEnabled = !autoSaveEnabled;
    updateToolbarButtons();
    showToast(autoSaveEnabled ? "Auto-save enabled" : "Auto-save disabled");
  });
  $("btn-attach").addEventListener("click", () => void attachToChat());
  $("btn-ask").addEventListener("click", () => openAskModal());

  $("btn-new-file").addEventListener("click", () => void promptCreateEntry(selectedTreeDir || workspace, "file"));
  $("btn-new-folder").addEventListener("click", () => void promptCreateEntry(selectedTreeDir || workspace, "dir"));
  $("btn-refresh-tree").addEventListener("click", () => {
    if (!workspace) return;
    void refreshDir(workspace);
    void refreshGitStatus();
    for (const d of expandedDirs) void refreshDir(d);
    showToast("Refreshed");
  });

  $("tree-filter").addEventListener("input", (ev) => {
    treeFilter = (ev.target as HTMLInputElement).value;
    renderTree();
  });

  $("banner-reload").addEventListener("click", () => {
    if (activeTabPath) void reloadTabFromDisk(activeTabPath);
  });
  $("banner-overwrite").addEventListener("click", () => {
    if (activeTabPath) void saveFile(activeTabPath, true);
  });

  $("status-pos").addEventListener("click", () => {
    if (editorView) gotoLine(editorView);
  });

  $("status-lang").addEventListener("click", () => {
    openLangModal();
  });

  $("lang-input").addEventListener("input", (ev) => {
    filterLangList((ev.target as HTMLInputElement).value);
  });
  $("lang-input").addEventListener("keydown", (ev) => {
    if (ev.key === "ArrowDown") {
      ev.preventDefault();
      langSelected = Math.min(langSelected + 1, Math.max(0, langItems.length - 1));
      renderLangList();
    } else if (ev.key === "ArrowUp") {
      ev.preventDefault();
      langSelected = Math.max(langSelected - 1, 0);
      renderLangList();
    } else if (ev.key === "Enter" && langItems[langSelected]) {
      ev.preventDefault();
      const target = langItems[langSelected];
      closeAllModals();
      setActiveTabLanguage(target.id);
    }
  });

  // Quick open input
  $("quickopen-input").addEventListener("input", (ev) => {
    const val = (ev.target as HTMLInputElement).value;
    if (quickDebounce) window.clearTimeout(quickDebounce);
    quickDebounce = window.setTimeout(() => void runQuickOpen(val), 80);
  });
  $("quickopen-input").addEventListener("keydown", (ev) => {
    if (ev.key === "ArrowDown") {
      ev.preventDefault();
      quickSelected = Math.min(quickSelected + 1, Math.max(0, quickItems.length - 1));
      renderQuickOpenList();
    } else if (ev.key === "ArrowUp") {
      ev.preventDefault();
      quickSelected = Math.max(quickSelected - 1, 0);
      renderQuickOpenList();
    } else if (ev.key === "Enter" && quickItems[quickSelected]) {
      ev.preventDefault();
      const target = quickItems[quickSelected];
      closeAllModals();
      void openFile(target.path, target.line);
    }
  });

  // Grep modal
  $("grep-submit").addEventListener("click", () => void runGrepSearch());
  $("grep-input").addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") {
      ev.preventDefault();
      void runGrepSearch();
    }
  });

  // Folder modal
  $("folder-go").addEventListener("click", () => {
    const val = ($("folder-input") as HTMLInputElement).value.trim();
    if (val) void loadFolderBrowser(val);
  });
  $("folder-open-current").addEventListener("click", () => {
    const val = ($("folder-input") as HTMLInputElement).value.trim() || browsingDir;
    if (val) void switchWorkspace(val);
  });
  $("folder-input").addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") {
      ev.preventDefault();
      const val = ($("folder-input") as HTMLInputElement).value.trim();
      if (val) void loadFolderBrowser(val);
    }
  });

  // Ask modal
  $("ask-submit").addEventListener("click", () => void submitAskAgent());
  $("ask-input").addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") {
      ev.preventDefault();
      void submitAskAgent();
    }
  });

  // Close modals on backdrop click or close buttons
  document.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", closeAllModals);
  });
  document.querySelectorAll(".modal-backdrop").forEach((bd) => {
    bd.addEventListener("click", (ev) => {
      if (ev.target === bd) closeAllModals();
    });
  });

  // Sidebar drag resizer
  const resizer = $("resizer");
  const sidebar = $("sidebar");
  let dragging = false;
  resizer.addEventListener("mousedown", (ev) => {
    dragging = true;
    resizer.classList.add("dragging");
    ev.preventDefault();
  });
  window.addEventListener("mousemove", (ev) => {
    if (!dragging) return;
    const w = Math.max(170, Math.min(420, ev.clientX));
    sidebar.style.width = `${w}px`;
  });
  window.addEventListener("mouseup", () => {
    if (!dragging) return;
    dragging = false;
    resizer.classList.remove("dragging");
  });

  // Global keyboard shortcuts
  window.addEventListener("keydown", (ev) => {
    const mod = ev.metaKey || ev.ctrlKey;
    if (ev.key === "Escape") {
      closeAllModals();
      return;
    }
    if (mod && ev.key.toLowerCase() === "s") {
      ev.preventDefault();
      if (ev.altKey) void saveAllFiles();
      else if (activeTabPath) void saveFile(activeTabPath);
    } else if (mod && ev.key.toLowerCase() === "p" && !ev.shiftKey) {
      ev.preventDefault();
      openQuickOpen();
    } else if (mod && ev.shiftKey && ev.key.toLowerCase() === "f") {
      ev.preventDefault();
      openGrepModal();
    } else if (mod && ev.key.toLowerCase() === "b") {
      ev.preventDefault();
      setSidebarCollapsed(!sidebarCollapsed);
    }
  });

  window.addEventListener("focus", () => {
    void checkExternalDiskChanges();
  });
  window.setInterval(() => {
    if (!document.hidden) void checkExternalDiskChanges();
  }, 4500);

  setSidebarCollapsed(sidebarCollapsed);
}

// Register MCP App handlers BEFORE connect()
app.ontoolinput = () => {
  // Optional loading indicator if needed
};

app.ontoolresult = (result) => {
  bootReceived = true;
  const data = parseToolResult(result);
  void applyBootstrap(data);
};

app.onhostcontextchanged = (ctx) => {
  if (ctx.theme) applyTheme(ctx.theme === "dark" ? "dark" : "light");
  if (ctx.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
};

async function start() {
  wireUI();
  await app.connect();
  const ctx = app.getHostContext();
  if (ctx?.theme) applyTheme(ctx.theme === "dark" ? "dark" : "light");
  if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);

  const caps = app.getHostCapabilities();
  canMessage = Boolean(caps?.message);
  canUpdateContext = Boolean(caps?.updateModelContext);
  updateToolbarButtons();

  // Fallback bootstrap if host didn't send an initial toolresult
  window.setTimeout(async () => {
    if (!bootReceived && !workspace) {
      try {
        const boot = await callBackend("app_get_bootstrap", {});
        await applyBootstrap(boot);
      } catch (err: any) {
        showToast(`Init failed: ${err?.message || err}`, true, 5000);
      }
    }
  }, 600);
}

void start();
