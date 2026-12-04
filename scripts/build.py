#!/usr/bin/env python3
"""Build a dependency-free GitHub Pages site, including category pages."""
import html
import json
import re
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def validate_catalog(catalog):
    categories = catalog.get("categories", [])
    images = catalog.get("images", [])
    ids = set()
    for category in categories:
        identity = category["id"]
        if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", identity) or identity in ids:
            raise ValueError(f"Invalid or duplicate category id: {identity}")
        if not isinstance(category["name"], str) or not category["name"].strip():
            raise ValueError("Category names must not be empty")
        ids.add(identity)
    image_ids = set()
    for image in images:
        if not isinstance(image["id"], str) or not image["id"] or image["id"] in image_ids:
            raise ValueError("Image IDs must be nonempty and unique")
        image_ids.add(image["id"])
        if image["category"] not in ids:
            raise ValueError(f"Unknown category for {image['id']}")
        source = ROOT / image["src"]
        if not image["src"].startswith("assets/images/") or not source.resolve().is_relative_to((ROOT / "assets/images").resolve()) or not source.is_file():
            raise ValueError(f"Missing or invalid image: {image['src']}")
        if not isinstance(image["title"], str) or not image["title"].strip():
            raise ValueError("Image titles must not be empty")
    return categories, images


def build():
    catalog = json.loads((ROOT / "catalog.json").read_text(encoding="utf-8"))
    categories, images = validate_catalog(catalog)
    output = ROOT / "dist"
    if output.exists():
        shutil.rmtree(output)
    output.mkdir()
    shutil.copytree(ROOT / "assets", output / "assets")
    template = (ROOT / "index.html").read_text(encoding="utf-8")
    (output / "index.html").write_text(template, encoding="utf-8")
    script = "window.FOR_REFUGEES_CATALOG = " + json.dumps(catalog, ensure_ascii=True, separators=(",", ":")) + ";\n"
    (output / "assets/catalog.js").write_text(script, encoding="utf-8")
    for category in categories:
        directory = output / "categories" / category["id"]
        directory.mkdir(parents=True)
        page = template.replace('content="./"', 'content="../../"').replace('href="./', 'href="../../').replace('src="./', 'src="../../')
        page = page.replace('<meta name="fr-category" content="">', f'<meta name="fr-category" content="{category["id"]}">')
        page = re.sub(r"<title>.*?</title>", lambda _: f"<title>{html.escape(category['name'])} | For Refugees image preview</title>", page)
        (directory / "index.html").write_text(page, encoding="utf-8")
    (output / ".nojekyll").touch()
    print(f"Built {len(images)} images and {len(categories)} category pages in {output}")


if __name__ == "__main__":
    build()
