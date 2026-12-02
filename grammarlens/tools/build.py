#!/usr/bin/env python3
"""Package the extension into ready-to-install zip files.

    python3 tools/build.py

Creates:
    dist/grammarlens-chrome-<version>.zip   (Chrome, Edge, Brave, Cốc Cốc, Opera)
    dist/grammarlens-firefox-<version>.zip  (Firefox 115+)
"""
import json
import pathlib
import zipfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
EXT = ROOT / "extension"
DIST = ROOT / "dist"

BACKGROUND_SCRIPTS = [
    "src/shared/settings.js",
    "src/shared/i18n.js",
    "src/shared/matches.js",
    "src/background/local-rules.js",
    "src/background/api.js",
    "src/background/background.js",
]


def files():
    for p in sorted(EXT.rglob("*")):
        if p.is_file() and p.name != ".DS_Store":
            yield p


def write_zip(target, manifest):
    with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED) as z:
        for p in files():
            rel = p.relative_to(EXT).as_posix()
            if rel == "manifest.json":
                z.writestr(rel, json.dumps(manifest, ensure_ascii=False, indent=2) + "\n")
            else:
                z.write(p, rel)
    print("wrote", target.relative_to(ROOT), f"({target.stat().st_size // 1024} KB)")


def main():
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


if __name__ == "__main__":
    main()
