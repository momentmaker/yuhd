# /// script
# requires-python = ">=3.12"
# dependencies = ["fonttools==4.60.1", "brotli==1.1.0"]
# ///
"""Writes the README sky's letters as outlines, since an image on GitHub can't load the site's font.

Run from the repository root after pnpm install: uv run tools/letters/outline.py
"""

import json
import string
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

FONT = Path("apps/web/node_modules/@fontsource-variable/ysabeau/files/ysabeau-latin-wght-italic.woff2")
OUT = Path("apps/web/worker/sky-letters.json")
WEIGHT = 400
LETTERS = string.ascii_letters + string.digits + " ,.:·’"

font = instantiateVariableFont(TTFont(FONT), {"wght": WEIGHT})
glyphs, cmap = font.getGlyphSet(), font.getBestCmap()
letters = {}
for letter in LETTERS:
    glyph = glyphs[cmap[ord(letter)]]
    pen = SVGPathPen(glyphs, ntos=lambda n: str(round(n)))
    glyph.draw(pen)
    letters[letter] = [round(glyph.width), pen.getCommands()]
OUT.write_text(json.dumps({"unitsPerEm": font["head"].unitsPerEm, "letters": letters}, ensure_ascii=False, indent=2) + "\n")
print(f"wrote {OUT}: {len(letters)} letters, {OUT.stat().st_size} bytes")
