"""Derive install icons from the existing UtiPlay logo (requires Pillow)."""
from pathlib import Path
from PIL import Image

brand = Path(__file__).resolve().parent.parent / "public" / "assets" / "brand"
logo = Image.open(brand / "utiplay-icon.png").convert("RGBA")
for filename, size, mark_size in [
    ("pwa-192.png", 192, 192),
    ("pwa-512.png", 512, 512),
    # Entire mark fits inside the central 80% diameter maskable safe circle.
    ("pwa-maskable-512.png", 512, 288),
]:
    canvas = Image.new("RGBA", (size, size), "#020e20")
    mark = logo.resize((mark_size, mark_size), Image.Resampling.LANCZOS)
    offset = (size - mark_size) // 2
    canvas.alpha_composite(mark, (offset, offset))
    canvas.convert("RGB").save(brand / filename, optimize=True)
