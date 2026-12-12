/* Copyright (c) 2026 Renat "MpaK" Ibragimov (https://aomega.co) - MIT License */
import type { StreamParser, StringStream } from "@codemirror/language";

// ---------------------------------------------------------------------------
// Elixir (.ex, .exs, mix.exs, .formatter.exs)
// ---------------------------------------------------------------------------

interface ElixirStringCtx {
  delim: string;
  triple: boolean;
  interpolate: boolean;
  token: "string" | "string.special" | "regexp";
  braceDepth: number; // >0 when inside #{ ... } interpolation
}

interface ElixirState {
  stack: ElixirStringCtx[];
  expectDefName: boolean;
  afterDot: boolean;
}

const ELIXIR_KEYWORDS = new Set([
  "def", "defp", "defmodule", "defprotocol", "defimpl", "defstruct",
  "defexception", "defmacro", "defmacrop", "defguard", "defguardp",
  "defdelegate", "defoverridable", "do", "end", "fn", "case", "cond",
  "if", "unless", "else", "with", "for", "try", "rescue", "catch",
  "after", "receive", "when", "and", "or", "not", "in", "use", "import",
  "alias", "require", "raise", "reraise", "throw", "quote", "unquote",
  "unquote_splicing", "super", "send", "spawn", "exit",
]);

const ELIXIR_DEF_KEYWORDS = new Set([
  "def", "defp", "defmacro", "defmacrop", "defguard", "defguardp", "defdelegate",
]);

const ELIXIR_SPECIAL = new Set([
  "__MODULE__", "__DIR__", "__ENV__", "__CALLER__", "__STACKTRACE__", "__struct__",
]);

const SIGIL_CLOSE: Record<string, string> = {
  "(": ")",
  "[": "]",
  "{": "}",
  "<": ">",
  "/": "/",
  "|": "|",
  '"': '"',
  "'": "'",
};

function tokenizeElixirString(stream: StringStream, state: ElixirState, ctx: ElixirStringCtx): string {
  if (ctx.interpolate && stream.match("#{")) {
    ctx.braceDepth = 1;
    return "punctuation";
  }

  while (!stream.eol()) {
    if (ctx.interpolate && stream.peek() === "#" && stream.match("#{", false)) {
      break;
    }
    if (ctx.triple) {
      if (stream.match(ctx.delim)) {
        // Sigil modifiers after closing delimiter
        if (ctx.token !== "string") stream.match(/^[a-zA-Z]+/);
        state.stack.pop();
        return ctx.token;
      }
      if (ctx.interpolate && stream.peek() === "\\") {
        stream.next();
        stream.next();
      } else {
        stream.next();
      }
    } else {
      const ch = stream.next();
      if (ch === "\\" && ctx.interpolate) {
        stream.next();
      } else if (ch === ctx.delim) {
        if (ctx.token !== "string") stream.match(/^[a-zA-Z]+/);
        state.stack.pop();
        return ctx.token;
      }
    }
  }
  return ctx.token;
}

export const elixirMode: StreamParser<ElixirState> = {
  name: "elixir",
  startState: () => ({ stack: [], expectDefName: false, afterDot: false }),
  copyState: (s) => ({
    stack: s.stack.map((c) => ({ ...c })),
    expectDefName: s.expectDefName,
    afterDot: s.afterDot,
  }),
  token(stream, state) {
    const top = state.stack.length > 0 ? state.stack[state.stack.length - 1] : null;
    if (top && top.braceDepth === 0) {
      return tokenizeElixirString(stream, state, top);
    }

    if (stream.eatSpace()) return null;

    // Interpolation brace tracking
    if (top && top.braceDepth > 0) {
      if (stream.peek() === "{") {
        stream.next();
        top.braceDepth++;
        state.afterDot = false;
        return "punctuation";
      }
      if (stream.peek() === "}") {
        stream.next();
        top.braceDepth--;
        state.afterDot = false;
        return "punctuation";
      }
    }

    // Comments
    if (stream.peek() === "#") {
      stream.skipToEnd();
      state.afterDot = false;
      return "comment";
    }

    // Triple-quoted heredocs
    if (stream.match('"""')) {
      state.expectDefName = false;
      state.afterDot = false;
      state.stack.push({ delim: '"""', triple: true, interpolate: true, token: "string", braceDepth: 0 });
      return "string";
    }
    if (stream.match("'''")) {
      state.expectDefName = false;
      state.afterDot = false;
      state.stack.push({ delim: "'''", triple: true, interpolate: true, token: "string", braceDepth: 0 });
      return "string";
    }

    // Regular strings & charlists
    if (stream.peek() === '"' || stream.peek() === "'") {
      state.expectDefName = false;
      state.afterDot = false;
      const q = stream.next()!;
      state.stack.push({ delim: q, triple: false, interpolate: true, token: "string", braceDepth: 0 });
      return "string";
    }

    // Sigils: ~p"...", ~r/.../i, ~H"""...""", ~w(...)a, ~S"..."
    if (stream.peek() === "~") {
      const m = stream.match(/^~([a-zA-Z])("""|'''|["'/|(\[{<])/);
      if (m && Array.isArray(m)) {
        state.expectDefName = false;
        state.afterDot = false;
        const sigilChar = m[1];
        const openDelim = m[2];
        const isUpper = sigilChar >= "A" && sigilChar <= "Z";
        const isRegex = sigilChar === "r" || sigilChar === "R";
        const triple = openDelim.length === 3;
        const closeDelim = triple ? openDelim : (SIGIL_CLOSE[openDelim] || openDelim);
        const token: ElixirStringCtx["token"] = isRegex ? "regexp" : "string.special";
        state.stack.push({
          delim: closeDelim,
          triple,
          interpolate: !isUpper,
          token,
          braceDepth: 0,
        });
        return token;
      }
    }

    // Module attributes: @moduledoc, @doc, @spec, @impl, @attr
    if (stream.match(/^@[a-zA-Z_][a-zA-Z0-9_]*[?!]?/)) {
      state.expectDefName = false;
      state.afterDot = false;
      return "meta";
    }

    // Quoted atoms: :"foo" or :'foo'
    if (stream.match(/^:"(?:[^"\\]|\\.)*"/) || stream.match(/^:'(?:[^'\\]|\\.)*'/)) {
      state.expectDefName = false;
      state.afterDot = false;
      return "atom";
    }

    // Atoms: :ok, :error, :Elixir.Foo, :__info__, :%, etc.
    if (stream.match(/^:[a-zA-Z_][a-zA-Z0-9_@]*[?!]?/) || stream.match(/^:(?:\+|\-|\*|\/|<>|\+\+|\-\-|===|!==|==|!=|<=|>=|<|>|\|\||&&|!|=~|\|>|<-|->|=>|::|%\{\}|%|\{\})/)) {
      state.expectDefName = false;
      state.afterDot = false;
      return "atom";
    }

    // Character codepoint literal: ?a, ?\n, ?\x1f
    if (stream.match(/^\?(?:\\x[0-9a-fA-F]{1,2}|\\u\{[0-9a-fA-F]+\}|\\.|[^\s])/)) {
      state.expectDefName = false;
      state.afterDot = false;
      return "number";
    }

    // Numbers: hex, bin, oct, float, integer with underscores
    if (
      stream.match(/^0x[0-9a-fA-F](?:_?[0-9a-fA-F])*/i) ||
      stream.match(/^0b[01](?:_?[01])*/i) ||
      stream.match(/^0o[0-7](?:_?[0-7])*/i) ||
      stream.match(/^\d(?:_?\d)*(?:\.\d(?:_?\d)*)?(?:[eE][+-]?\d(?:_?\d)*)?/)
    ) {
      state.expectDefName = false;
      state.afterDot = false;
      return "number";
    }

    // Module / Alias names (PascalCase)
    if (stream.match(/^[A-Z][a-zA-Z0-9_]*/)) {
      state.expectDefName = false;
      state.afterDot = false;
      return "typeName";
    }

    // Identifiers, keywords, keyword list keys, function definitions & calls
    if (stream.match(/^[a-z_][a-zA-Z0-9_]*[?!]?/)) {
      const word = stream.current();
      const wasAfterDot = state.afterDot;
      state.afterDot = false;

      // Keyword list key like `to:` or `do:` (not `::`)
      if (stream.peek() === ":" && !stream.match("::", false)) {
        stream.next();
        state.expectDefName = false;
        return "atom";
      }

      if (state.expectDefName && word !== "unquote") {
        state.expectDefName = false;
        return "variableName.definition.function";
      }

      if (!wasAfterDot) {
        if (word === "true" || word === "false") return "bool";
        if (word === "nil") return "null";
        if (ELIXIR_SPECIAL.has(word)) return "variableName.special";

        if (ELIXIR_KEYWORDS.has(word)) {
          if (ELIXIR_DEF_KEYWORDS.has(word)) {
            state.expectDefName = true;
          }
          return "keyword";
        }
      }

      if (stream.peek() === "(") {
        return "variableName.function";
      }

      if (wasAfterDot) {
        return "propertyName";
      }

      return "variableName";
    }

    // Multi-character operators
    if (stream.match(/^(?:\|>|->|=>|<-|<>|\+\+|--|::|===|!==|==|!=|<=|>=|=~|&&&|\|\|\||&&|\|\||\\\\|\.\.\.|\.\.|~~~|<<<|>>>|\^\^\^)/)) {
      state.expectDefName = false;
      state.afterDot = false;
      return "operator";
    }

    // Single-character operators and punctuation
    const ch = stream.next()!;
    state.afterDot = ch === ".";
    if ("=+-*/<>!&|^%\\".includes(ch)) {
      if (ch !== "=") state.expectDefName = false;
      return "operator";
    }
    if ("()[]{},.;:".includes(ch)) {
      return "punctuation";
    }

    return null;
  },
  languageData: {
    commentTokens: { line: "#" },
  },
};

// ---------------------------------------------------------------------------
// GraphQL (.graphql, .gql)
// ---------------------------------------------------------------------------

interface GraphQLState {
  inBlockString: boolean;
}

const GRAPHQL_KEYWORDS = new Set([
  "query", "mutation", "subscription", "fragment", "on", "type", "interface",
  "union", "enum", "input", "scalar", "schema", "extend", "implements",
  "directive", "repeatable",
]);

export const graphqlMode: StreamParser<GraphQLState> = {
  name: "graphql",
  startState: () => ({ inBlockString: false }),
  token(stream, state) {
    if (state.inBlockString) {
      while (!stream.eol()) {
        if (stream.match('"""')) {
          state.inBlockString = false;
          return "string";
        }
        if (stream.peek() === "\\") {
          stream.next();
          stream.next();
        } else {
          stream.next();
        }
      }
      return "string";
    }

    if (stream.eatSpace()) return null;

    if (stream.peek() === "#") {
      stream.skipToEnd();
      return "comment";
    }

    if (stream.match('"""')) {
      state.inBlockString = true;
      return "string";
    }

    if (stream.match(/^"(?:[^"\\]|\\.)*"/)) {
      return "string";
    }

    if (stream.match(/^@[a-zA-Z_][a-zA-Z0-9_]*/)) {
      return "meta";
    }

    if (stream.match(/^\$[a-zA-Z_][a-zA-Z0-9_]*/)) {
      return "variableName.special";
    }

    if (stream.match(/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/)) {
      return "number";
    }

    if (stream.match(/^[A-Z][a-zA-Z0-9_]*/)) {
      const w = stream.current();
      if (/^[A-Z0-9_]+$/.test(w) && w.length > 1) return "atom";
      return "typeName";
    }

    if (stream.match(/^[a-z_][a-zA-Z0-9_]*/)) {
      const w = stream.current();
      if (w === "true" || w === "false") return "bool";
      if (w === "null") return "null";
      if (GRAPHQL_KEYWORDS.has(w)) return "keyword";
      if (stream.peek() === "(" || stream.peek() === ":") return "propertyName";
      return "variableName";
    }

    if (stream.match("...")) return "operator";

    const ch = stream.next()!;
    if ("=!|&".includes(ch)) return "operator";
    if ("()[]{}:,".includes(ch)) return "punctuation";
    return null;
  },
  languageData: {
    commentTokens: { line: "#" },
  },
};

// ---------------------------------------------------------------------------
// HCL / Terraform (.tf, .tfvars, .hcl, .nomad)
// ---------------------------------------------------------------------------

interface HclState {
  inBlockComment: boolean;
  heredocEnd: string | null;
}

const HCL_KEYWORDS = new Set([
  "resource", "data", "variable", "output", "locals", "module", "provider",
  "terraform", "backend", "required_providers", "provisioner", "connection",
  "lifecycle", "dynamic", "content", "moved", "import", "check", "assert",
  "removed", "ephemeral", "for", "in", "if", "else", "endif", "endfor",
]);

const HCL_TYPES = new Set([
  "string", "number", "bool", "list", "map", "set", "object", "tuple", "any",
]);

export const hclMode: StreamParser<HclState> = {
  name: "hcl",
  startState: () => ({ inBlockComment: false, heredocEnd: null }),
  token(stream, state) {
    if (state.heredocEnd) {
      const line = stream.string.trim();
      stream.skipToEnd();
      if (line === state.heredocEnd) {
        state.heredocEnd = null;
      }
      return "string";
    }

    if (state.inBlockComment) {
      if (stream.match("*/")) {
        state.inBlockComment = false;
        return "comment";
      }
      stream.next();
      return "comment";
    }

    if (stream.eatSpace()) return null;

    if (stream.match("//") || stream.peek() === "#") {
      stream.skipToEnd();
      return "comment";
    }
    if (stream.match("/*")) {
      state.inBlockComment = true;
      return "comment";
    }

    // Heredoc: <<EOF or <<-EOF
    const hd = stream.match(/^<<-?([A-Za-z_][A-Za-z0-9_]*)/);
    if (hd && Array.isArray(hd)) {
      state.heredocEnd = hd[1];
      return "string";
    }

    if (stream.match(/^"(?:[^"\\]|\\.)*"/)) {
      return "string";
    }

    if (stream.match(/^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/)) {
      return "number";
    }

    if (stream.match(/^[a-zA-Z_][a-zA-Z0-9_-]*/)) {
      const w = stream.current();
      if (w === "true" || w === "false") return "bool";
      if (w === "null") return "null";
      if (HCL_KEYWORDS.has(w)) return "keyword";
      if (HCL_TYPES.has(w)) return "typeName";
      if (stream.peek() === "(") return "variableName.function";
      if (stream.match(/^\s*=/, false)) return "propertyName";
      return "variableName";
    }

    if (stream.match(/^(?:==|!=|<=|>=|&&|\|\||=>|\.\.\.)/)) return "operator";
    const ch = stream.next()!;
    if ("=+-*/%<>!?:".includes(ch)) return "operator";
    if ("()[]{},.".includes(ch)) return "punctuation";
    return null;
  },
  languageData: {
    commentTokens: { line: "#", block: { open: "/*", close: "*/" } },
  },
};

// ---------------------------------------------------------------------------
// Makefile / Justfile (Makefile, *.mk, Justfile)
// ---------------------------------------------------------------------------

const MAKE_KEYWORDS = new Set([
  "ifeq", "ifneq", "ifdef", "ifndef", "else", "endif", "include", "-include",
  "sinclude", "export", "unexport", "override", "define", "endef", "undefine",
  "private", "vpath", "set", "alias", "mod", "import",
]);

export const makefileMode: StreamParser<{ inRecipe: boolean }> = {
  name: "makefile",
  startState: () => ({ inRecipe: false }),
  token(stream, state) {
    if (stream.sol()) {
      state.inRecipe = stream.peek() === "\t";
    }

    if (stream.eatSpace()) return null;

    if (stream.peek() === "#") {
      stream.skipToEnd();
      return "comment";
    }

    // Variable expansion: $(VAR), ${VAR}, $@, $<, $^, $*
    if (stream.match(/^\$\([^)]+\)/) || stream.match(/^\$\{[^}]+\}/) || stream.match(/^\$[@<^*+?%]/)) {
      return "variableName.special";
    }

    // Strings
    if (stream.match(/^"(?:[^"\\]|\\.)*"/) || stream.match(/^'(?:[^'\\]|\\.)*'/)) {
      return "string";
    }

    // Target at start of line
    if (!state.inRecipe && stream.sol()) {
      if (stream.match(/^\.[A-Z_]+(?=\s*:)/)) {
        return "meta";
      }
      if (stream.match(/^[a-zA-Z0-9_./%-]+(?=\s*:[^=])/)) {
        return "variableName.definition.function";
      }
      if (stream.match(/^[a-zA-Z0-9_./%-]+(?=\s*:$)/)) {
        return "variableName.definition.function";
      }
    }

    // Variable assignment
    if (!state.inRecipe && stream.match(/^[a-zA-Z_][a-zA-Z0-9_-]*(?=\s*(?::=|\?=|\+=|::=|!=|=))/)) {
      return "propertyName";
    }

    if (stream.match(/^-?[a-zA-Z_][a-zA-Z0-9_-]*/)) {
      const w = stream.current();
      if (MAKE_KEYWORDS.has(w)) return "keyword";
      return "variableName";
    }

    if (stream.match(/^(?:::=|:=|\?=|\+=|!=)/)) return "operator";
    const ch = stream.next()!;
    if ("=:@|-+><".includes(ch)) return "operator";
    if ("()[]{},;".includes(ch)) return "punctuation";
    return null;
  },
  languageData: {
    commentTokens: { line: "#" },
  },
};

// ---------------------------------------------------------------------------
// Zig (.zig, .zon)
// ---------------------------------------------------------------------------

const ZIG_KEYWORDS = new Set([
  "addrspace", "align", "allowzero", "and", "anyframe", "asm", "async",
  "await", "break", "callconv", "catch", "comptime", "const", "continue",
  "defer", "else", "enum", "errdefer", "error", "export", "extern", "fn",
  "for", "if", "inline", "linksection", "noalias", "noinline", "nosuspend",
  "opaque", "or", "orelse", "packed", "pub", "resume", "return", "struct",
  "suspend", "switch", "test", "threadlocal", "try", "union", "unreachable",
  "usingnamespace", "var", "volatile", "while",
]);

const ZIG_TYPES = new Set([
  "bool", "f16", "f32", "f64", "f80", "f128", "void", "noreturn", "type",
  "anyerror", "anyopaque", "anytype", "comptime_int", "comptime_float",
  "usize", "isize", "c_char", "c_short", "c_ushort", "c_int", "c_uint",
  "c_long", "c_ulong", "c_longlong", "c_ulonglong", "c_longdouble",
]);

export const zigMode: StreamParser<{ expectFn: boolean }> = {
  name: "zig",
  startState: () => ({ expectFn: false }),
  token(stream, state) {
    if (stream.eatSpace()) return null;

    if (stream.match("//")) {
      stream.skipToEnd();
      return "comment";
    }

    // Multiline string literal \\...
    if (stream.match("\\\\")) {
      stream.skipToEnd();
      return "string";
    }

    if (stream.match(/^"(?:[^"\\]|\\.)*"/) || stream.match(/^'(?:[^'\\]|\\.)*'/)) {
      state.expectFn = false;
      return "string";
    }

    // Builtins: @import, @as, @intCast
    if (stream.match(/^@[a-zA-Z_][a-zA-Z0-9_]*/)) {
      state.expectFn = false;
      return "meta";
    }

    // Numbers
    if (
      stream.match(/^0x[0-9a-fA-F_]+(?:\.[0-9a-fA-F_]+)?(?:[pP][+-]?\d+)?/) ||
      stream.match(/^0b[01_]+/) ||
      stream.match(/^0o[0-7_]+/) ||
      stream.match(/^\d[\d_]*(?:\.[\d_]+)?(?:[eE][+-]?[\d_]+)?/)
    ) {
      state.expectFn = false;
      return "number";
    }

    // Enum/field literals like `.foo`
    if (stream.match(/^\.[a-zA-Z_][a-zA-Z0-9_]*/)) {
      state.expectFn = false;
      return "propertyName";
    }

    if (stream.match(/^[a-zA-Z_][a-zA-Z0-9_]*/)) {
      const w = stream.current();
      if (state.expectFn) {
        state.expectFn = false;
        return "variableName.definition.function";
      }
      if (w === "true" || w === "false") return "bool";
      if (w === "null" || w === "undefined") return "null";
      if (ZIG_KEYWORDS.has(w)) {
        if (w === "fn") state.expectFn = true;
        return "keyword";
      }
      if (ZIG_TYPES.has(w) || /^[iu]\d+$/.test(w)) return "typeName";
      if (/^[A-Z]/.test(w)) return "typeName";
      if (stream.peek() === "(") return "variableName.function";
      return "variableName";
    }

    if (stream.match(/^(?:==|!=|<=|>=|=>|\+\+|\*\*|<<|>>|\.\.\.|\.\.)/)) return "operator";
    const ch = stream.next()!;
    if ("=+-*/%<>!&|^~?".includes(ch)) return "operator";
    if ("()[]{},.;:".includes(ch)) return "punctuation";
    return null;
  },
  languageData: {
    commentTokens: { line: "//" },
  },
};

// ---------------------------------------------------------------------------
// Nix (.nix)
// ---------------------------------------------------------------------------

interface NixState {
  inBlockComment: boolean;
  inMultiString: boolean;
}

const NIX_KEYWORDS = new Set([
  "let", "in", "with", "rec", "inherit", "if", "then", "else", "assert", "or",
  "import", "builtins", "throw", "abort",
]);

export const nixMode: StreamParser<NixState> = {
  name: "nix",
  startState: () => ({ inBlockComment: false, inMultiString: false }),
  token(stream, state) {
    if (state.inBlockComment) {
      if (stream.match("*/")) {
        state.inBlockComment = false;
        return "comment";
      }
      stream.next();
      return "comment";
    }

    if (state.inMultiString) {
      while (!stream.eol()) {
        if (stream.match("''$") || stream.match("'''")) continue;
        if (stream.match("''")) {
          state.inMultiString = false;
          return "string";
        }
        stream.next();
      }
      return "string";
    }

    if (stream.eatSpace()) return null;

    if (stream.peek() === "#") {
      stream.skipToEnd();
      return "comment";
    }
    if (stream.match("/*")) {
      state.inBlockComment = true;
      return "comment";
    }
    if (stream.match("''")) {
      state.inMultiString = true;
      return "string";
    }
    if (stream.match(/^"(?:[^"\\]|\\.)*"/)) {
      return "string";
    }
    // Search paths like <nixpkgs> or relative/absolute paths ./foo /foo/bar
    if (stream.match(/^<[a-zA-Z0-9._+-]+(?:\/[a-zA-Z0-9._+-]+)*>/) || stream.match(/^(?:\.\.?\/|\/)[a-zA-Z0-9._+-/]+/)) {
      return "string.special";
    }
    if (stream.match(/^\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/)) {
      return "number";
    }
    if (stream.match(/^[a-zA-Z_][a-zA-Z0-9_'-]*/)) {
      const w = stream.current();
      if (w === "true" || w === "false") return "bool";
      if (w === "null") return "null";
      if (NIX_KEYWORDS.has(w)) return "keyword";
      if (stream.match(/^\s*=/, false)) return "propertyName";
      return "variableName";
    }
    if (stream.match(/^(?:\/\/|\+\+|->|==|!=|<=|>=|&&|\|\||\.\.\.)/)) return "operator";
    const ch = stream.next()!;
    if ("=+-*/<>!?:@".includes(ch)) return "operator";
    if ("()[]{},.;".includes(ch)) return "punctuation";
    return null;
  },
  languageData: {
    commentTokens: { line: "#", block: { open: "/*", close: "*/" } },
  },
};

// ---------------------------------------------------------------------------
// Prisma (.prisma)
// ---------------------------------------------------------------------------

const PRISMA_KEYWORDS = new Set([
  "model", "enum", "type", "view", "datasource", "generator",
]);

const PRISMA_TYPES = new Set([
  "String", "Boolean", "Int", "BigInt", "Float", "Decimal", "DateTime",
  "Json", "Bytes", "Unsupported",
]);

export const prismaMode: StreamParser<Record<string, never>> = {
  name: "prisma",
  startState: () => ({}),
  token(stream) {
    if (stream.eatSpace()) return null;
    if (stream.match("//")) {
      stream.skipToEnd();
      return "comment";
    }
    if (stream.match(/^"(?:[^"\\]|\\.)*"/)) return "string";
    if (stream.match(/^@@?[a-zA-Z_][a-zA-Z0-9_.]*/)) return "meta";
    if (stream.match(/^-?\d+(?:\.\d+)?/)) return "number";
    if (stream.match(/^[a-zA-Z_][a-zA-Z0-9_]*/)) {
      const w = stream.current();
      if (w === "true" || w === "false") return "bool";
      if (w === "null") return "null";
      if (PRISMA_KEYWORDS.has(w)) return "keyword";
      if (PRISMA_TYPES.has(w) || /^[A-Z]/.test(w)) return "typeName";
      if (stream.peek() === "(") return "variableName.function";
      return "propertyName";
    }
    const ch = stream.next()!;
    if ("=?".includes(ch)) return "operator";
    if ("()[]{},:".includes(ch)) return "punctuation";
    return null;
  },
  languageData: {
    commentTokens: { line: "//" },
  },
};
