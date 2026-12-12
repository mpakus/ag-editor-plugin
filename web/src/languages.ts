/* Copyright (c) 2026 Renat "MpaK" Ibragimov (https://aomega.co) - MIT License */
import type { Extension } from "@codemirror/state";
import { Language, LanguageSupport, StreamLanguage } from "@codemirror/language";
import type { StreamParser } from "@codemirror/language";

// Official Lezer-based CodeMirror 6 languages
import { javascript } from "@codemirror/lang-javascript";
import { json } from "@codemirror/lang-json";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { sass } from "@codemirror/lang-sass";
import { less } from "@codemirror/lang-less";
import { vue } from "@codemirror/lang-vue";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { python } from "@codemirror/lang-python";
import { rust } from "@codemirror/lang-rust";
import { go } from "@codemirror/lang-go";
import { cpp } from "@codemirror/lang-cpp";
import { java } from "@codemirror/lang-java";
import { php } from "@codemirror/lang-php";
import { sql } from "@codemirror/lang-sql";
import { yaml } from "@codemirror/lang-yaml";
import { xml } from "@codemirror/lang-xml";

// Legacy CodeMirror modes wrapped via StreamLanguage
import { ruby } from "@codemirror/legacy-modes/mode/ruby";
import { shell } from "@codemirror/legacy-modes/mode/shell";
import {
  csharp,
  dart,
  kotlin,
  objectiveC,
  objectiveCpp,
  scala,
  shader,
} from "@codemirror/legacy-modes/mode/clike";
import { swift } from "@codemirror/legacy-modes/mode/swift";
import { toml } from "@codemirror/legacy-modes/mode/toml";
import { dockerFile } from "@codemirror/legacy-modes/mode/dockerfile";
import { properties } from "@codemirror/legacy-modes/mode/properties";
import { diff } from "@codemirror/legacy-modes/mode/diff";
import { lua } from "@codemirror/legacy-modes/mode/lua";
import { perl } from "@codemirror/legacy-modes/mode/perl";
import { r } from "@codemirror/legacy-modes/mode/r";
import { haskell } from "@codemirror/legacy-modes/mode/haskell";
import { erlang } from "@codemirror/legacy-modes/mode/erlang";
import { clojure } from "@codemirror/legacy-modes/mode/clojure";
import { groovy } from "@codemirror/legacy-modes/mode/groovy";
import { powerShell } from "@codemirror/legacy-modes/mode/powershell";
import { cmake } from "@codemirror/legacy-modes/mode/cmake";
import { nginx } from "@codemirror/legacy-modes/mode/nginx";
import { protobuf } from "@codemirror/legacy-modes/mode/protobuf";
import { stex } from "@codemirror/legacy-modes/mode/stex";
import { crystal } from "@codemirror/legacy-modes/mode/crystal";
import { julia } from "@codemirror/legacy-modes/mode/julia";
import { elm } from "@codemirror/legacy-modes/mode/elm";
import { fSharp, oCaml } from "@codemirror/legacy-modes/mode/mllike";
import { pug } from "@codemirror/legacy-modes/mode/pug";
import { stylus } from "@codemirror/legacy-modes/mode/stylus";
import { coffeeScript } from "@codemirror/legacy-modes/mode/coffeescript";
import { jinja2 } from "@codemirror/legacy-modes/mode/jinja2";
import { scheme } from "@codemirror/legacy-modes/mode/scheme";
import { commonLisp } from "@codemirror/legacy-modes/mode/commonlisp";
import { pascal } from "@codemirror/legacy-modes/mode/pascal";
import { fortran } from "@codemirror/legacy-modes/mode/fortran";
import { vb } from "@codemirror/legacy-modes/mode/vb";
import { verilog } from "@codemirror/legacy-modes/mode/verilog";
import { vhdl } from "@codemirror/legacy-modes/mode/vhdl";
import { http } from "@codemirror/legacy-modes/mode/http";
import { gherkin } from "@codemirror/legacy-modes/mode/gherkin";
import { wast } from "@codemirror/legacy-modes/mode/wast";
import { d } from "@codemirror/legacy-modes/mode/d";

// Custom first-class stream modes
import {
  elixirMode,
  graphqlMode,
  hclMode,
  makefileMode,
  nixMode,
  prismaMode,
  zigMode,
} from "./custom-modes";

export type LanguageMeta = {
  id: string;
  label: string;
  aliases?: string[];
};

const streamCache = new Map<StreamParser<any>, StreamLanguage<any>>();
function streamLang(parser: StreamParser<any>): Language {
  let lang = streamCache.get(parser);
  if (!lang) {
    lang = StreamLanguage.define(parser);
    streamCache.set(parser, lang);
  }
  return lang;
}

const supportCache = new Map<string, Language | LanguageSupport>();

function resolveLanguageObject(langId: string): Language | LanguageSupport | null {
  const key = langId.toLowerCase();
  const cached = supportCache.get(key);
  if (cached) return cached;

  let resolved: Language | LanguageSupport | null = null;
  switch (key) {
    // Web / JS / TS
    case "javascript":
      resolved = javascript();
      break;
    case "jsx":
      resolved = javascript({ jsx: true });
      break;
    case "typescript":
      resolved = javascript({ typescript: true });
      break;
    case "tsx":
      resolved = javascript({ typescript: true, jsx: true });
      break;
    case "json":
      resolved = json();
      break;
    case "html":
      resolved = html();
      break;
    case "vue":
      resolved = vue();
      break;
    case "css":
      resolved = css();
      break;
    case "scss":
      resolved = sass({ indented: false });
      break;
    case "sass":
      resolved = sass({ indented: true });
      break;
    case "less":
      resolved = less();
      break;
    case "xml":
      resolved = xml();
      break;
    case "markdown":
      resolved = markdown({
        base: markdownLanguage,
        codeLanguages: resolveMarkdownCodeLanguage,
      });
      break;

    // Backend & Systems
    case "python":
      resolved = python();
      break;
    case "rust":
      resolved = rust();
      break;
    case "go":
      resolved = go();
      break;
    case "c":
    case "cpp":
      resolved = cpp();
      break;
    case "java":
      resolved = java();
      break;
    case "php":
      resolved = php();
      break;
    case "sql":
      resolved = sql();
      break;
    case "yaml":
      resolved = yaml();
      break;

    // Custom modern languages
    case "elixir":
      resolved = streamLang(elixirMode);
      break;
    case "graphql":
      resolved = streamLang(graphqlMode);
      break;
    case "hcl":
    case "terraform":
      resolved = streamLang(hclMode);
      break;
    case "makefile":
      resolved = streamLang(makefileMode);
      break;
    case "zig":
      resolved = streamLang(zigMode);
      break;
    case "nix":
      resolved = streamLang(nixMode);
      break;
    case "prisma":
      resolved = streamLang(prismaMode);
      break;

    // Popular legacy-modes languages
    case "ruby":
      resolved = streamLang(ruby);
      break;
    case "shell":
      resolved = streamLang(shell);
      break;
    case "csharp":
      resolved = streamLang(csharp);
      break;
    case "kotlin":
      resolved = streamLang(kotlin);
      break;
    case "scala":
      resolved = streamLang(scala);
      break;
    case "dart":
      resolved = streamLang(dart);
      break;
    case "objc":
      resolved = streamLang(objectiveC);
      break;
    case "objcpp":
      resolved = streamLang(objectiveCpp);
      break;
    case "glsl":
      resolved = streamLang(shader);
      break;
    case "swift":
      resolved = streamLang(swift);
      break;
    case "toml":
      resolved = streamLang(toml);
      break;
    case "dockerfile":
      resolved = streamLang(dockerFile);
      break;
    case "ini":
    case "properties":
      resolved = streamLang(properties);
      break;
    case "diff":
      resolved = streamLang(diff);
      break;
    case "lua":
      resolved = streamLang(lua);
      break;
    case "perl":
      resolved = streamLang(perl);
      break;
    case "r":
      resolved = streamLang(r);
      break;
    case "haskell":
      resolved = streamLang(haskell);
      break;
    case "erlang":
      resolved = streamLang(erlang);
      break;
    case "clojure":
      resolved = streamLang(clojure);
      break;
    case "groovy":
      resolved = streamLang(groovy);
      break;
    case "powershell":
      resolved = streamLang(powerShell);
      break;
    case "cmake":
      resolved = streamLang(cmake);
      break;
    case "nginx":
      resolved = streamLang(nginx);
      break;
    case "protobuf":
      resolved = streamLang(protobuf);
      break;
    case "latex":
      resolved = streamLang(stex);
      break;
    case "crystal":
      resolved = streamLang(crystal);
      break;
    case "julia":
      resolved = streamLang(julia);
      break;
    case "elm":
      resolved = streamLang(elm);
      break;
    case "ocaml":
      resolved = streamLang(oCaml);
      break;
    case "fsharp":
      resolved = streamLang(fSharp);
      break;
    case "pug":
      resolved = streamLang(pug);
      break;
    case "stylus":
      resolved = streamLang(stylus);
      break;
    case "coffeescript":
      resolved = streamLang(coffeeScript);
      break;
    case "jinja":
      resolved = streamLang(jinja2);
      break;
    case "scheme":
      resolved = streamLang(scheme);
      break;
    case "lisp":
      resolved = streamLang(commonLisp);
      break;
    case "pascal":
      resolved = streamLang(pascal);
      break;
    case "fortran":
      resolved = streamLang(fortran);
      break;
    case "vb":
      resolved = streamLang(vb);
      break;
    case "verilog":
      resolved = streamLang(verilog);
      break;
    case "vhdl":
      resolved = streamLang(vhdl);
      break;
    case "http":
      resolved = streamLang(http);
      break;
    case "gherkin":
      resolved = streamLang(gherkin);
      break;
    case "wast":
      resolved = streamLang(wast);
      break;
    case "d":
      resolved = streamLang(d);
      break;
    default:
      return null;
  }

  if (resolved) {
    supportCache.set(key, resolved);
  }
  return resolved;
}

export const LANGUAGE_LIST: LanguageMeta[] = [
  { id: "plaintext", label: "Plain Text", aliases: ["text", "txt", "plain"] },
  { id: "c", label: "C", aliases: ["h"] },
  { id: "cpp", label: "C++", aliases: ["c++", "cc", "cxx", "hpp"] },
  { id: "csharp", label: "C#", aliases: ["cs", "c#"] },
  { id: "clojure", label: "Clojure", aliases: ["clj", "cljs", "edn"] },
  { id: "cmake", label: "CMake" },
  { id: "coffeescript", label: "CoffeeScript", aliases: ["coffee"] },
  { id: "crystal", label: "Crystal", aliases: ["cr"] },
  { id: "css", label: "CSS" },
  { id: "d", label: "D" },
  { id: "dart", label: "Dart" },
  { id: "diff", label: "Diff / Patch", aliases: ["patch"] },
  { id: "dockerfile", label: "Dockerfile", aliases: ["docker", "containerfile"] },
  { id: "elixir", label: "Elixir", aliases: ["ex", "exs", "iex"] },
  { id: "elm", label: "Elm" },
  { id: "erlang", label: "Erlang", aliases: ["erl", "hrl"] },
  { id: "fortran", label: "Fortran", aliases: ["f90", "f95"] },
  { id: "fsharp", label: "F#", aliases: ["fs", "f#"] },
  { id: "gherkin", label: "Gherkin", aliases: ["feature", "cucumber"] },
  { id: "glsl", label: "GLSL / Shader", aliases: ["hlsl", "wgsl", "shader"] },
  { id: "go", label: "Go", aliases: ["golang"] },
  { id: "graphql", label: "GraphQL", aliases: ["gql"] },
  { id: "groovy", label: "Groovy / Gradle", aliases: ["gradle"] },
  { id: "haskell", label: "Haskell", aliases: ["hs"] },
  { id: "hcl", label: "HCL / Terraform", aliases: ["tf", "terraform", "tfvars"] },
  { id: "html", label: "HTML", aliases: ["htm", "erb", "heex", "eex", "svelte", "astro"] },
  { id: "http", label: "HTTP" },
  { id: "ini", label: "INI / Properties", aliases: ["properties", "cfg", "conf", "env", "dotenv"] },
  { id: "java", label: "Java" },
  { id: "javascript", label: "JavaScript", aliases: ["js", "mjs", "cjs", "node"] },
  { id: "jinja", label: "Jinja2", aliases: ["jinja2", "j2"] },
  { id: "json", label: "JSON", aliases: ["jsonc", "jsonl", "json5"] },
  { id: "jsx", label: "JSX" },
  { id: "julia", label: "Julia", aliases: ["jl"] },
  { id: "kotlin", label: "Kotlin", aliases: ["kt", "kts"] },
  { id: "latex", label: "LaTeX", aliases: ["tex", "bib"] },
  { id: "less", label: "Less" },
  { id: "lisp", label: "Common Lisp", aliases: ["elisp", "cl"] },
  { id: "lua", label: "Lua", aliases: ["luau"] },
  { id: "makefile", label: "Makefile", aliases: ["make", "mk", "justfile", "just"] },
  { id: "markdown", label: "Markdown", aliases: ["md", "mdx"] },
  { id: "nginx", label: "Nginx" },
  { id: "nix", label: "Nix" },
  { id: "objc", label: "Objective-C", aliases: ["objective-c"] },
  { id: "objcpp", label: "Objective-C++", aliases: ["objective-c++"] },
  { id: "ocaml", label: "OCaml", aliases: ["ml"] },
  { id: "pascal", label: "Pascal", aliases: ["delphi"] },
  { id: "perl", label: "Perl", aliases: ["pl", "pm"] },
  { id: "php", label: "PHP" },
  { id: "powershell", label: "PowerShell", aliases: ["ps1", "pwsh"] },
  { id: "prisma", label: "Prisma" },
  { id: "protobuf", label: "Protocol Buffers", aliases: ["proto"] },
  { id: "pug", label: "Pug", aliases: ["jade"] },
  { id: "python", label: "Python", aliases: ["py", "py3", "python3"] },
  { id: "r", label: "R" },
  { id: "ruby", label: "Ruby", aliases: ["rb"] },
  { id: "rust", label: "Rust", aliases: ["rs"] },
  { id: "sass", label: "Sass" },
  { id: "scala", label: "Scala" },
  { id: "scheme", label: "Scheme / Racket", aliases: ["scm", "rkt"] },
  { id: "scss", label: "SCSS" },
  { id: "shell", label: "Shell / Bash", aliases: ["sh", "bash", "zsh", "fish", "console"] },
  { id: "sql", label: "SQL", aliases: ["postgres", "postgresql", "mysql", "sqlite", "pgsql"] },
  { id: "stylus", label: "Stylus", aliases: ["styl"] },
  { id: "swift", label: "Swift" },
  { id: "toml", label: "TOML" },
  { id: "tsx", label: "TSX" },
  { id: "typescript", label: "TypeScript", aliases: ["ts", "mts", "cts"] },
  { id: "vb", label: "Visual Basic", aliases: ["vbs", "vbnet"] },
  { id: "verilog", label: "Verilog / SystemVerilog", aliases: ["sv"] },
  { id: "vhdl", label: "VHDL" },
  { id: "vue", label: "Vue" },
  { id: "wast", label: "WebAssembly Text", aliases: ["wat", "wasm"] },
  { id: "xml", label: "XML / SVG", aliases: ["svg", "plist", "xaml"] },
  { id: "yaml", label: "YAML", aliases: ["yml"] },
  { id: "zig", label: "Zig", aliases: ["zon"] },
];

const aliasToId = new Map<string, string>();
const idToLabel = new Map<string, string>();
for (const entry of LANGUAGE_LIST) {
  aliasToId.set(entry.id, entry.id);
  idToLabel.set(entry.id, entry.label);
  for (const alias of entry.aliases || []) {
    aliasToId.set(alias.toLowerCase(), entry.id);
  }
}

function resolveMarkdownCodeLanguage(info: string): Language | null {
  const token = (info || "").trim().split(/\s+/)[0]?.toLowerCase() || "";
  if (!token) return null;
  const canonical = aliasToId.get(token);
  if (!canonical || canonical === "plaintext" || canonical === "markdown") return null;
  const obj = resolveLanguageObject(canonical);
  if (!obj) return null;
  return obj instanceof LanguageSupport ? obj.language : obj;
}

export function getLanguageExtension(lang: string): Extension {
  const canonical = aliasToId.get((lang || "").toLowerCase()) || (lang || "").toLowerCase();
  if (!canonical || canonical === "plaintext") return [];
  const obj = resolveLanguageObject(canonical);
  return obj ?? [];
}

export function getLanguageLabel(lang: string): string {
  const key = (lang || "plaintext").toLowerCase();
  return idToLabel.get(key) || key.toUpperCase();
}
