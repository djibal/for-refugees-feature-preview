#!/usr/bin/env python3
"""Copy a reference image folder into the public gallery. Subfolders are categories."""
import argparse
import hashlib
import json
import re
import shutil
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".avif", ".bmp"}


def slug(value):
    text = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", text).strip("-") or "category"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path, help="Folder containing reference images")
    args = parser.parse_args()
    folder = args.folder.expanduser().resolve()
    if not folder.is_dir():
        parser.error(f"Folder not found: {folder}")
    files = sorted((path for path in folder.rglob("*") if path.is_file() and path.suffix.lower() in EXTENSIONS and not path.is_symlink()), key=lambda path: str(path).casefold())
    if not files:
        parser.error("No supported images found; existing catalog was preserved.")
    categories, category_names, images = [], {}, []
    destination = ROOT / "assets/images"
    destination.mkdir(parents=True, exist_ok=True)
    for path in files:
        relative = path.relative_to(folder)
        name = " / ".join(relative.parts[:-1]) or "General"
        if name not in category_names:
            identity = slug(name)
            if identity in category_names.values():
                identity += "-" + hashlib.sha256(name.encode()).hexdigest()[:8]
            category_names[name] = identity
            categories.append({"id": identity, "name": name})
        digest = hashlib.sha256(str(relative).encode()).hexdigest()[:12]
        filename = f"{slug(path.stem)}-{digest}{path.suffix.lower()}"
        target = destination / filename
        if path.resolve() != target.resolve():
            shutil.copy2(path, target)
        title = re.sub(r"^\d+[\s._-]+", "", path.stem)
        title = re.sub(r"[_-]+", " ", title).strip() or path.stem
        images.append({"id": "image-" + digest, "title": title, "category": category_names[name], "src": "assets/images/" + filename, "filename": path.name, "alt": title})
    catalog = {"categories": categories, "images": images}
    (ROOT / "catalog.json").write_text(json.dumps(catalog, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (ROOT / "assets/catalog.js").write_text("window.FOR_REFUGEES_CATALOG = " + json.dumps(catalog, ensure_ascii=True) + ";\n", encoding="utf-8")
    print(f"Imported {len(images)} images in {len(categories)} categories. Run python3 scripts/build.py next.")


if __name__ == "__main__":
    main()
