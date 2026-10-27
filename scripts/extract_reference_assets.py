"""Extract unique embedded image assets from requirements/ui_html."""

from __future__ import annotations

import base64
import hashlib
import html
import json
import mimetypes
import re
import unicodedata
from collections import defaultdict
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote_to_bytes


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "requirements" / "ui_html"
OUTPUT = ROOT / "public" / "assets" / "reference"
MANIFEST = ROOT / "src" / "data" / "asset-manifest.json"


class ImageParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.images: list[tuple[str, str]] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag != "img":
            return
        values = dict(attrs)
        src = values.get("src") or values.get("data-src") or ""
        alt = " ".join((values.get("alt") or "").split())
        if src.startswith("data:image/"):
            self.images.append((alt, src))


def decode_data_url(url: str) -> tuple[str, bytes] | None:
    match = re.match(r"data:([^;,]+)?(;base64)?,(.*)", url, re.DOTALL)
    if not match:
        return None
    mime = match.group(1) or "application/octet-stream"
    payload = match.group(3)
    try:
        data = base64.b64decode(payload) if match.group(2) else unquote_to_bytes(payload)
    except (ValueError, base64.binascii.Error):
        return None
    if mime == "image/svg+xml":
        text = html.unescape(data.decode("utf-8", errors="ignore"))
        if "fill-opacity=\"0\"" in text and "<rect" in text and len(text) < 400:
            return None
    return mime, data


def slug(value: str) -> str:
    normalized = unicodedata.normalize("NFKD", value)
    ascii_text = normalized.encode("ascii", "ignore").decode("ascii").lower()
    return re.sub(r"[^a-z0-9]+", "-", ascii_text).strip("-")[:60]


def main() -> None:
    assets: dict[str, dict] = {}
    for source_file in sorted(SOURCE.glob("*.html")):
        parser = ImageParser()
        parser.feed(source_file.read_text(encoding="utf-8", errors="replace"))
        for alt, url in parser.images:
            decoded = decode_data_url(url)
            if not decoded:
                continue
            mime, data = decoded
            digest = hashlib.sha256(data).hexdigest()
            item = assets.setdefault(
                digest,
                {
                    "mime": mime,
                    "bytes": len(data),
                    "alts": set(),
                    "sources": set(),
                    "data": data,
                },
            )
            if alt:
                item["alts"].add(alt)
            item["sources"].add(source_file.name)

    OUTPUT.mkdir(parents=True, exist_ok=True)
    MANIFEST.parent.mkdir(parents=True, exist_ok=True)
    entries = []
    aliases: dict[str, list[str]] = defaultdict(list)
    extension_map = {
        "image/jpeg": ".jpg",
        "image/png": ".png",
        "image/webp": ".webp",
        "image/gif": ".gif",
        "image/svg+xml": ".svg",
        "image/avif": ".avif",
    }
    for digest, item in sorted(assets.items()):
        alts = sorted(item["alts"])
        preferred = next((alt for alt in alts if slug(alt)), "image")
        ext = extension_map.get(item["mime"], mimetypes.guess_extension(item["mime"]) or ".img")
        filename = f"{slug(preferred) or 'image'}-{digest[:8]}{ext}"
        relative = f"/assets/reference/{filename}"
        (OUTPUT / filename).write_bytes(item["data"])
        entries.append(
            {
                "path": relative,
                "mime": item["mime"],
                "bytes": item["bytes"],
                "alts": alts,
                "sources": sorted(item["sources"]),
            }
        )
        for alt in alts:
            key = slug(alt)
            if key:
                aliases[key].append(relative)

    for key in aliases:
        aliases[key] = sorted(
            set(aliases[key]),
            key=lambda path: next(entry["bytes"] for entry in entries if entry["path"] == path),
            reverse=True,
        )
    MANIFEST.write_text(
        json.dumps({"assets": entries, "byAlias": aliases}, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    total_bytes = sum(item["bytes"] for item in assets.values())
    print(f"Extracted {len(entries)} unique assets ({total_bytes / 1_000_000:.1f} MB) from {len(list(SOURCE.glob('*.html')))} HTML files.")
    print(f"Manifest: {MANIFEST.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
