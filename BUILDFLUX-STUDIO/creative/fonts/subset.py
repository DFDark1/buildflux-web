"""Build the site's text face from Mona Sans (SIL OFL 1.1).

    pip install "fonttools[woff]"
    npm pack @fontsource-variable/mona-sans     # and unpack it
    python creative/fonts/subset.py site   files/mona-sans-latin-wdth-normal.woff2      src/fonts/bf-sans.woff2
    python creative/fonts/subset.py latin  files/mona-sans-latin-wdth-normal.woff2      src/fonts/bf-sans-latin.woff2
    python creative/fonts/subset.py latin2 files/mona-sans-latin-ext-wdth-normal.woff2  src/fonts/bf-sans-latin2.woff2

All keep both axes (width 75-125, weight 400-700). "site" has the characters the site itself uses.
The other two hold the rest of the Latin alphabets for what visitors type, such as their names.
Browsers fetch them only when one of their characters appears (unicode-range in src/app/layout.tsx).
"Mona" is a Reserved Font Name, so the modified files carry their own name.
"""
import sys
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

kind, src, out = sys.argv[1:4]
font = TTFont(src)
instancer.instantiateVariableFont(font, {"wght": (400, 400, 700)}, inplace=True)

site = "".join(map(chr, range(0x20, 0x7F))) + "\u00a0©®×·–—‘’“”…•éèêëáàâäöüóòôúùûñçíîïßÉÖÜÄ€£"
latin = "".join(c for c in map(chr, [*range(0xA1, 0x100), 0x131, 0x152, 0x153, 0x201A, 0x201E, 0x2039, 0x203A, 0x2122]) if c not in site)
latin2 = "".join(map(chr, [*range(0x100, 0x180), *range(0x218, 0x21C), 0x1E9E]))
chars = {"site": site, "latin": latin, "latin2": latin2}[kind]
opts = subset.Options()
opts.layout_features = ["kern", "liga", "ccmp", "locl", "mark", "tnum", "pnum"]
opts.hinting = False
opts.flavor = "woff2"
opts.name_IDs = ["*"]
s = subset.Subsetter(opts)
s.populate(text=chars)
s.subset(font)

for rec in list(font["name"].names):
    if rec.nameID in (1, 3, 4, 6, 16, 25):
        plain = "BFSans" if rec.nameID in (3, 6, 25) else "BF Sans"
        font["name"].setName(plain, rec.nameID, rec.platformID, rec.platEncID, rec.langID)
font.flavor = "woff2"
font.save(out)
codes = sorted(font.getBestCmap())
ranges, start = [], None
for a, b in zip(codes, codes[1:] + [None]):
    start = a if start is None else start
    if b != a + 1:
        ranges.append(f"U+{start:X}" + (f"-{a:X}" if a != start else ""))
        start = None
print("unicode-range:", ", ".join(ranges))
print(out, len(font.getGlyphOrder()), "glyphs", [(a.axisTag, a.minValue, a.defaultValue, a.maxValue) for a in font["fvar"].axes])
