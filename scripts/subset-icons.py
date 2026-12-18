"""Rebuild the site's two icon subsets with fonttools[woff]. Run only when the glyph list changes."""
from pathlib import Path
import re

from fontTools import subset
from fontTools.ttLib import TTFont

root = Path(__file__).resolve().parents[1]
fonts = root / "assets/webfonts"
definitions = (root / "_sass/vendor/font-awesome/_variables.scss").read_text(encoding="utf-8")
codes = {key: int(value, 16) for key, value in
         re.findall(r"\$fa-var-([\w-]+):\s*\\([\da-f]+);", definitions)}

# The original faces remain available for icons outside these ranges.
for style, weight, names in [
    ("solid", 900, "envelope rss-square file-alt sun moon building-columns location-dot"),
    ("brands", 400, "linkedin github"),
]:
    points = sorted({codes[name] for name in names.split()})
    original = fonts / f"fa-{style}-{weight}.woff2"
    target = fonts / f"site-{style}-v1.woff2"
    font = TTFont(original, recalcTimestamp=False)
    assert set(points) <= set(font.getBestCmap())
    opt = subset.Options()
    opt.name_IDs += [13, 14]
    keep = subset.Subsetter(options=opt)
    keep.populate(unicodes=points)
    keep.subset(font)
    family = f"Site Icons {style.title()}"
    for key, value in {
        1: family, 3: family + " v1", 4: family, 6: family.replace(" ", ""),
        13: "Subset of Font Awesome Free 6.5.2. Copyright 2024 Fonticons, Inc. SIL Open Font License 1.1.",
        14: "https://openfontlicense.org/open-font-license-official-text/",
    }.items():
        font["name"].setName(value, key, 3, 1, 0x409)
    font.save(target)
    output = TTFont(target)
    assert sorted(output.getBestCmap()) == points
    print(target.name, target.stat().st_size, "bytes", ", ".join(f"U+{c:04X}" for c in points))
