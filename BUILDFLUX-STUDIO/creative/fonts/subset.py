"""Build the site's text face from Mona Sans (SIL OFL 1.1).

    pip install "fonttools[woff]"
    python creative/fonts/subset.py path/to/mona-sans-latin-wdth-normal.woff2 src/fonts/bf-sans.woff2

Keeps both axes (width 75-125, weight 400-700) and only the characters the site can need.
"Mona" is a Reserved Font Name, so the modified file carries its own name.
"""
import sys
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

src, out = sys.argv[1:3]
font = TTFont(src)
instancer.instantiateVariableFont(font, {"wght": (400, 400, 700)}, inplace=True)

chars = "".join(map(chr, range(0x20, 0x7F))) + "\u00a0©®×·–—‘’“”…•éèêëáàâäöüóòôúùûñçíîïßÉÖÜÄ€£"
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
print(out, len(font.getGlyphOrder()), "glyphs", [(a.axisTag, a.minValue, a.defaultValue, a.maxValue) for a in font["fvar"].axes])
