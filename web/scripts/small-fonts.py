# Makes the small fonts in src/fonts: the heading and number fonts cut to the characters pages nearly always use, a third
# of the full files, so they can arrive before the page is drawn. Anything else (ł, é, Λ) comes from the full font
# (app/layout.tsx), fetched only then. Both fonts may be changed and passed on (src/fonts/OFL-*.txt); General Sans may not.
#   uvx --from 'fonttools[woff]' python scripts/small-fonts.py
import re
import urllib.request
from io import BytesIO

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

CHARS = [*range(0x20, 0x7F), 0xA0, *map(ord, "·×–—‘’“”…")]
FEATURES = ["kern", "mark", "mkmk", "ccmp", "locl", "calt", "liga", "pnum", "tnum"]
CSS = "https://fonts.googleapis.com/css2?family={}&display=swap"
BROWSER = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36"
FONTS = {
    "BricolageGrotesque-500": ("Bricolage+Grotesque:opsz,wght@12..96,500", None),
    "BricolageGrotesque-600": ("Bricolage+Grotesque:opsz,wght@12..96,600", None),
    "GeistMono": ("Geist+Mono:wght@100..900", {"wght": (400, 700)}),
}


def get(url: str) -> bytes:
    return urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": BROWSER})).read()


for name, (query, axes) in FONTS.items():
    latin = re.search(r"/\* latin \*/.*?url\((.*?)\)", get(CSS.format(query)).decode(), re.S)
    assert latin, "Google Fonts changed its answer"
    font = TTFont(BytesIO(get(latin.group(1))))
    cut = subset.Subsetter(subset.Options(layout_features=FEATURES, hinting=False, name_IDs=["*"]))
    cut.populate(unicodes=CHARS)
    cut.subset(font)
    if axes:
        font = instancer.instantiateVariableFont(font, axes)
    font.flavor = "woff2"
    font.save(f"src/fonts/{name}.woff2")
