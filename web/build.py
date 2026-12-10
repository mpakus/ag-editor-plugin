#!/usr/bin/env python3
"""
Bundle web/src/main.ts + styles.css + template.html into ../ui/app.html.
Copyright (c) 2026 Renat "MpaK" Ibragimov (https://aomega.co)
"""

import shutil
import subprocess
from pathlib import Path

WEB_DIR = Path(__file__).resolve().parent
OUT_HTML = WEB_DIR.parent / "ui" / "app.html"
BUNDLE_JS = WEB_DIR / "dist" / "bundle.js"

# Find esbuild binary (platform optionalDependency or node_modules/.bin/esbuild)
esbuild_candidates = list((WEB_DIR / "node_modules" / "@esbuild").glob("*/bin/esbuild"))
bin_esbuild = WEB_DIR / "node_modules" / ".bin" / "esbuild"
if esbuild_candidates:
    esbuild = str(esbuild_candidates[0])
elif bin_esbuild.exists():
    esbuild = str(bin_esbuild)
else:
    found = shutil.which("esbuild")
    if not found:
        raise SystemExit("esbuild not found. Run `npm install` in web/ first.")
    esbuild = found

BUNDLE_JS.parent.mkdir(parents=True, exist_ok=True)
OUT_HTML.parent.mkdir(parents=True, exist_ok=True)

subprocess.run(
    [
        esbuild,
        str(WEB_DIR / "src" / "main.ts"),
        "--bundle",
        "--minify",
        "--format=iife",
        "--target=es2022",
        f"--outfile={BUNDLE_JS}",
    ],
    cwd=str(WEB_DIR),
    check=True,
)

template = (WEB_DIR / "src" / "template.html").read_text(encoding="utf-8")
css = (WEB_DIR / "src" / "styles.css").read_text(encoding="utf-8")
js = BUNDLE_JS.read_text(encoding="utf-8").replace("</script", "<\\/script")

html = template.replace("/*__INLINE_CSS__*/", css).replace("/*__INLINE_JS__*/", js)
OUT_HTML.write_text(html, encoding="utf-8")

size_kb = len(html.encode("utf-8")) / 1024
print(f"Built {OUT_HTML} ({size_kb:.1f} KiB)")
