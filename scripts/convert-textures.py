#!/usr/bin/env python3
"""Re-encode the JPEG textures as WebP (quality 85) next to the sources.

Development tool only (needs Pillow); the game itself has no runtime dependency
on it. The original JPEGs are in git history (before the WebP conversion).

    python3 scripts/convert-textures.py path/to/jpgs src/textures
"""
import sys
from pathlib import Path
from PIL import Image

source, target = Path(sys.argv[1]), Path(sys.argv[2])
for jpg in sorted(source.glob('*.jpg')):
    out = target / (jpg.stem + '.webp')
    Image.open(jpg).convert('RGB').save(out, 'WEBP', quality=85, method=6)
    print(f'{jpg.name}: {jpg.stat().st_size} -> {out.stat().st_size} bytes')
