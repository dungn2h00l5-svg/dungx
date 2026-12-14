#!/usr/bin/env python3
"""Package GrammarLens into ready-to-use zip files.

    python3 tools/build.py

Steps:
    1. copies the checking engine (engine/) into the extension (extension/src/engine/)
    2. creates
       dist/grammarlens-chrome-<version>.zip   (Chrome, Edge, Brave, Cốc Cốc, Opera)
       dist/grammarlens-firefox-<version>.zip  (Firefox 115+)
       dist/grammarlens-app-<version>.zip      (standalone offline app: open GrammarLens.html)
"""
import json
import pathlib
import shutil
import zipfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
EXT = ROOT / "extension"
ENGINE = ROOT / "engine"
APP = ROOT / "app"
DIST = ROOT / "dist"

ENGINE_FILES = [
    "data/en.js",
    "data/vi.js",
    "data/thes-core.js",
    "data/thes-en.js",
    "src/core.js",
    "src/en-spell.js",
    "src/en-grammar.js",
    "src/en-learner.js",
    "src/en-style.js",
    "src/vi.js",
    "src/vi-style.js",
    "src/common.js",
    "src/synonyms.js",
    "src/engine.js",
]

BACKGROUND_SCRIPTS = (
    [
        "src/shared/settings.js",
        "src/shared/i18n.js",
        "src/shared/matches.js",
    ]
    + ["src/engine/" + f for f in ENGINE_FILES]
    + [
        "src/ai/ai.js",
        "src/background/api.js",
        "src/background/background.js",
    ]
)

APP_LAUNCHER = """<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<title>GrammarLens</title>
<meta http-equiv="refresh" content="0; url=app/index.html">
</head>
<body style="font-family: system-ui, sans-serif; padding: 2rem">
<a href="app/index.html">Mở GrammarLens / Open GrammarLens</a>
</body>
</html>
"""


def sync_engine():
    """Copy the engine into the extension so the extension stays self-contained."""
    target = EXT / "src" / "engine"
    if target.exists():
        shutil.rmtree(target)
    for rel in ENGINE_FILES:
        dst = target / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(ENGINE / rel, dst)
    shutil.copyfile(ROOT / "THIRD_PARTY_NOTICES.md", target / "THIRD_PARTY_NOTICES.md")
    # The optional AI assistant client is shared by the extension and the app.
    ai = EXT / "src" / "ai"
    ai.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(ROOT / "ai" / "ai.js", ai / "ai.js")
    print("synced engine + ai →", target.relative_to(ROOT))


def files(base):
    for p in sorted(base.rglob("*")):
        if p.is_file() and p.name != ".DS_Store":
            yield p


def write_zip(target, manifest):
    with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED) as z:
        for p in files(EXT):
            rel = p.relative_to(EXT).as_posix()
            if rel == "manifest.json":
                z.writestr(rel, json.dumps(manifest, ensure_ascii=False, indent=2) + "\n")
            else:
                z.write(p, rel)
    print("wrote", target.relative_to(ROOT), f"({target.stat().st_size // 1024} KB)")


def write_app_zip(target):
    top = "GrammarLens/"
    with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr(top + "GrammarLens.html", APP_LAUNCHER)
        for p in files(APP):
            z.write(p, top + "app/" + p.relative_to(APP).as_posix())
        for rel in ENGINE_FILES:
            z.write(ENGINE / rel, top + "engine/" + rel)
        z.write(ROOT / "ai" / "ai.js", top + "ai/ai.js")
        for extra in ("LICENSE", "THIRD_PARTY_NOTICES.md"):
            if (ROOT / extra).exists():
                z.write(ROOT / extra, top + extra)
    print("wrote", target.relative_to(ROOT), f"({target.stat().st_size // 1024} KB)")


def main():
    sync_engine()
    manifest = json.loads((EXT / "manifest.json").read_text(encoding="utf-8"))
    version = manifest["version"]
    DIST.mkdir(exist_ok=True)
    for old in DIST.glob("grammarlens-*.zip"):
        old.unlink()

    write_zip(DIST / f"grammarlens-chrome-{version}.zip", manifest)

    firefox = json.loads(json.dumps(manifest))
    firefox["background"] = {"scripts": BACKGROUND_SCRIPTS}
    firefox["browser_specific_settings"] = {
        "gecko": {"id": "grammarlens@dungx.local", "strict_min_version": "115.0"}
    }
    write_zip(DIST / f"grammarlens-firefox-{version}.zip", firefox)

    write_app_zip(DIST / f"grammarlens-app-{version}.zip")


if __name__ == "__main__":
    main()
