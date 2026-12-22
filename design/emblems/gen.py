"""Level emblems, colour pass (mock, 22 Dec 2026).

16x16 pixel maps -> SVG (one path per colour, crisp edges). Ramps come from tokens the site already
uses (LEVEL_TINT, LeetCode medium/hard, GitHub greens), so the emblems belong to this site and not to
any reference. Run: python3 -I gen.py  (writes emblems.html and svg/ next to this file).
"""

import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))

# Shared ramps. Outline is the darkest tone of the object's own hue, never black.
GOLD = {"O": "#7A4A00", "D": "#C98A00", "M": "#FFB700", "L": "#FFD84D", "H": "#FFF3A0"}
RUBY = {"R": "#F63737", "r": "#A3201F"}
FIRE = {"O": "#7A1410", "R": "#E8342B", "G": "#FF7A1A", "Y": "#FFB700", "C": "#FFF3A0"}
CLAY = {"O": "#5A2416", "D": "#9C3F27", "M": "#C9573A", "L": "#E8896A"}
LEAF = {"o": "#0F4A26", "g": "#216E39", "G": "#40C463", "l": "#9BE9A8"}
SHELL = {"O": "#8C8270", "D": "#D9D1C0", "M": "#EEE8DA", "L": "#FAF7F0", "W": "#FFFFFF", "s": "#B5A88E"}

EMBLEMS = {
    "top": {
        "name": "Top",
        "band": "BQ 9 and up",
        "old": "crown",
        "pal": {**GOLD, **RUBY},
        "map": [
            "................",
            "................",
            ".......OO.......",
            "......OHHO......",
            ".OO...OLLO...OO.",
            "OHLO...OO...OLMO",
            "OLMO..OLMO..OMDO",
            ".OLO.OLLMMO.OMO.",
            ".OLMOLLMMMMOMDO.",
            ".OLLLLMMMMMMMDO.",
            ".OOOOOOOOOOOOOO.",
            ".OHRrLMRrMLRrDO.",
            ".OLrrMMrrMMrrDO.",
            ".OOOOOOOOOOOOOO.",
            "................",
            "................",
        ],
    },
    "strong": {
        "name": "Strong",
        "band": "BQ 8 to 9",
        "old": "flame",
        "pal": FIRE,
        "map": [
            "................",
            "......O.........",
            ".....ORO........",
            ".....ORO........",
            "....ORRGO..O....",
            "....ORGGO.ORO...",
            "...ORGGYGOORO...",
            "..ORRGYYGGORRO..",
            "..ORGYYCYGGRGO..",
            ".ORRGYCCYYGGRO..",
            ".ORGYCCCCYYGRO..",
            ".ORGYCCCCCYGRO..",
            ".ORGGYCCCYYGRO..",
            "..ORGGYYYYGRO...",
            "...OORRRRRROO...",
            ".....OOOOOO.....",
        ],
    },
    "builder": {
        "name": "Builder",
        "band": "BQ 6 to 8",
        "old": "brick",
        "pal": CLAY,
        "map": [
            "................",
            "................",
            ".....OOOOOO.....",
            ".....OLLLMO.....",
            ".....OLMMDO.....",
            ".....OMDDDO.....",
            "..OOOOOOOOOOOO..",
            "..OLLLLMOLLLMO..",
            "..OLMMMDOLMMDO..",
            "..OMDDDDOMDDDO..",
            "OOOOOOOOOOOOOOOO",
            "OLLLMOLLLMOLLLMO",
            "OLMMDOLMMDOLMMDO",
            "OMDDDOMDDDOMDDDO",
            "OOOOOOOOOOOOOOOO",
            "................",
        ],
    },
    "starting": {
        "name": "Starting",
        "band": "BQ 4 to 6",
        "old": "sprout",
        "pal": {**LEAF, **CLAY},
        "map": [
            "................",
            ".oooo......oooo.",
            "olllGo....ollGGo",
            "oGllGGo..oGlGGgo",
            ".oGGGGgoogGGGgo.",
            "..ooGGggggGgoo..",
            "....oogGGgoo....",
            "......oGgo......",
            "......oGgo......",
            ".OOOOOOOOOOOOOO.",
            ".OLLLLMMMMMMMDO.",
            ".OOOOOOOOOOOOOO.",
            "..OLMMMMMMMMDO..",
            "..OLMMMMMMMDDO..",
            "...OMMMMMMMDO...",
            "...OOOOOOOOOO...",
        ],
    },
    "newcomer": {
        "name": "Newcomer",
        "band": "Below BQ 4",
        "old": "egg",
        "pal": SHELL,
        "map": [
            "......OOOO......",
            ".....OLLMMO.....",
            "....OLWLMMMO....",
            "...OLWLMMMMMO...",
            "...OLLMMsMMMO...",
            "..OLLMMMMMMMDO..",
            "..OLMMMMMMsMDO..",
            "..OLMsMMMMMMDO..",
            ".OLMMMMMMMMMDDO.",
            ".OMMMMMMsMMMDDO.",
            ".OMMMMMMMMMDDDO.",
            ".OMMsMMMMMMDDDO.",
            "..OMMMMMMMDDDO..",
            "..ODMMMMMDDDDO..",
            "...OODDDDDDOO...",
            ".....OOOOOO.....",
        ],
    },
}

# Monochrome level icons the emblems replaced (Pixelarticons crown/flame/brick, ours egg/sprout), for the before/after mock.
OLD_MONO = {
    "crown": "M3 3h2v12H3zm16 0h2v12h-2zm-8 0h2v2h-2zM9 5h2v2H9zM5 5h2v2H5zM3 3h2v2H3zm4 4h2v2H7zm6-2h2v2h-2zm2 2h2v2h-2zm2-2h2v2h-2zM5 15h14v2H5zm-2 4h18v2H3z",
    "flame": "M9 2h2v4H9zM7 6h2v2H7zM5 8h2v2H5zm8 2h2v2h-2zm2-2h2v2h-2zm2 2h2v2h-2zm2 2h2v6h-2zM3 10h2v8H3zm8-4h2v4h-2zm6 12h2v2h-2zM7 20h10v2H7zm-2-2h2v2H5zm4-2h6v4H9zM11 14h2v3h-2z",
    "brick": "M4 2h16v2H4zm0 18h16v2H4zM2 4h2v16H2zm18 0h2v16h-2zM4 8h16v2H4zm0 6h16v2H4zM6 4h2v4H6zm2 12h2v4H8zm6-12h2v4h-2zm2 12h2v4h-2zm-5-6h2v4h-2z",
    "sprout": "M2 2h6v2h-6zM16 2h6v2h-6zM0 4h2v2h-2zM8 4h2v2h-2zM14 4h2v2h-2zM22 4h2v2h-2zM0 6h2v2h-2zM10 6h2v2h-2zM14 6h2v2h-2zM22 6h2v2h-2zM2 8h2v2h-2zM12 8h4v2h-4zM20 8h2v2h-2zM4 10h8v2h-8zM14 10h6v2h-6zM12 12h2v2h-2zM12 14h2v2h-2zM12 16h2v2h-2zM4 18h16v2h-16zM4 20h2v2h-2zM18 20h2v2h-2zM6 22h12v2h-12z",
    "egg": "M8 2h8v2h-8zM6 4h2v2h-2zM16 4h2v2h-2zM4 6h2v2h-2zM18 6h2v2h-2zM4 8h2v2h-2zM18 8h2v2h-2zM2 10h2v2h-2zM20 10h2v2h-2zM2 12h2v2h-2zM20 12h2v2h-2zM2 14h2v2h-2zM20 14h2v2h-2zM2 16h2v2h-2zM20 16h2v2h-2zM4 18h2v2h-2zM18 18h2v2h-2zM6 20h12v2h-12z",
}

# Dark mode: the darkest outline tones vanish on #0A0A0A, so lift each outline one step.
DARK_OUTLINE = {"#7A4A00": "#B07A1A", "#7A1410": "#B8302A", "#5A2416": "#9C4A33",
                "#0F4A26": "#2E8A4E", "#8C8270": "#A89E8A"}


def svg(key, size=None, dark=False):
    e = EMBLEMS[key]
    rows = e["map"]
    assert len(rows) == 16 and all(len(r) == 16 for r in rows), (key, [len(r) for r in rows])
    by_colour = {}
    for y, row in enumerate(rows):
        x = 0
        while x < 16:
            ch = row[x]
            if ch == ".":
                x += 1
                continue
            run = x
            while run < 16 and row[run] == ch:
                run += 1
            colour = e["pal"][ch]
            if dark:
                colour = DARK_OUTLINE.get(colour, colour)
            by_colour.setdefault(colour, []).append(f"M{x} {y}h{run - x}v1h-{run - x}z")
            x = run
    paths = "".join(f'<path fill="{c}" d="{"".join(d)}"/>' for c, d in by_colour.items())
    wh = f' width="{size}" height="{size}"' if size else ""
    return (f'<svg viewBox="0 0 16 16"{wh} shape-rendering="crispEdges" role="img" '
            f'aria-label="{e["name"]}" xmlns="http://www.w3.org/2000/svg">{paths}</svg>')


def old_icon(name, size):
    # The old mono icons were removed from icons-data.ts when the emblems shipped; keep their paths here.
    d = OLD_MONO[name]
    return (f'<svg viewBox="0 0 24 24" width="{size}" height="{size}" fill="currentColor" '
            f'shape-rendering="crispEdges" aria-hidden="true"><path d="{d}"/></svg>')


def main():
    os.makedirs(os.path.join(HERE, "svg"), exist_ok=True)
    for k in EMBLEMS:
        open(os.path.join(HERE, "svg", f"{k}.svg"), "w").write(svg(k))
        open(os.path.join(HERE, "svg", f"{k}-dark.svg"), "w").write(svg(k, dark=True))

    order = ["top", "strong", "builder", "starting", "newcomer"]

    def ladder(dark):
        cells = []
        for k in order:
            e = EMBLEMS[k]
            cells.append(
                f'<li><div class="pair"><span class="old">{old_icon(e["old"], 24)}</span>'
                f'<span class="arrow">→</span>{svg(k, 48, dark)}</div>'
                f'<b>{e["name"]}</b><small>{e["band"]}</small></li>')
        return "".join(cells)

    def sizes(dark):
        out = []
        for s in (16, 32, 48):
            out.append(f'<div class="sz"><span>{s}</span>' + "".join(svg(k, s, dark) for k in order) + "</div>")
        return "".join(out)

    def badges(dark):
        return ('<div class="badges">' + "".join(f'<span class="lv">{svg(k, 16, dark)}{EMBLEMS[k]["name"]}</span>' for k in order)
                + '</div><div class="badges">' + "".join(f'<span class="lv big">{svg(k, 32, dark)}{EMBLEMS[k]["name"]}</span>' for k in order[:3]) + '</div>')

    def rows(dark):
        people = {"top": ("9.4", "3 students"), "strong": ("8.6", "11 students"),
                  "builder": ("7.1", "38 students"), "starting": ("4.9", "64 students"),
                  "newcomer": ("2.3", "120 students")}
        return "".join(
            f'<div class="lvrow">{svg(k, 16, dark)}<div><b>{EMBLEMS[k]["name"]}</b>'
            f'<small>{EMBLEMS[k]["band"]}</small></div><em>{people[k][1]}</em></div>' for k in order)

    ramps = [("Gold (Top)", GOLD, "LEVEL_TINT top #FFF3A0, lc-medium #FFB700"),
             ("Ruby (gems)", RUBY, "lc-hard #F63737"),
             ("Fire (Strong)", FIRE, "LEVEL_TINT strong, lc-medium, lc-hard"),
             ("Clay (Builder, pot)", CLAY, "LEVEL_TINT builder #FFD3D0, deepened"),
             ("Leaf (Starting)", LEAF, "gh-1, gh-2, gh-4"),
             ("Shell (Newcomer)", SHELL, "LEVEL_TINT newcomer, warmed")]
    ramp_html = "".join(
        f'<div class="ramp"><div class="sw">' +
        "".join(f'<i style="background:{c}" title="{c}"></i>' for c in p.values()) +
        f'</div><b>{n}</b><small>{src}</small></div>' for n, p, src in ramps)

    def panel(dark):
        cls = "panel dark" if dark else "panel"
        title = "Dark" if dark else "Light"
        return f'''<section class="{cls}"><h3>{title}</h3>
<ol class="ladder">{ladder(dark)}</ol>
<h4>Sizes in px (multiples of 16, so every cell lands on whole pixels)</h4><div class="sizes">{sizes(dark)}</div>
<h4>In context: profile badge and level list</h4>{badges(dark)}
<div class="rows">{rows(dark)}</div></section>'''

    html = f'''<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Level emblems, colour pass</title>
<link rel="preconnect" href="https://api.fontshare.com">
<link href="https://api.fontshare.com/v2/css?f[]=general-sans@400,500,600&display=swap" rel="stylesheet">
<link href="https://fonts.googleapis.com/css2?family=Geist+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>
:root{{--ink:#111114;--ink2:#45464d;--ink3:#6b6c74;--wash:#f4f4f6;--line:#e7e7eb;--page:#fff;
--sans:"General Sans",ui-sans-serif,system-ui,sans-serif;--mono:"Geist Mono",ui-monospace,monospace}}
*{{box-sizing:border-box}}
body{{margin:0;background:var(--page);color:var(--ink);font:15px/1.5 var(--sans)}}
.wrap{{max-width:1208px;margin:0 auto;padding:40px 24px 64px}}
h1{{font:600 32px/1.1 var(--sans);letter-spacing:-.03em;margin:0 0 8px}}
.lede{{color:var(--ink2);max-width:640px;margin:0 0 32px}}
.grid{{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px}}
.panel{{border:1px solid var(--line);border-radius:20px;padding:24px;background:#fff}}
.panel.dark{{background:#0A0A0A;border-color:#222;color:#EDEDED;--ink2:#A1A1A1;--ink3:#8A8A8A;--wash:#1C1C1C;--line:#222}}
h3{{font:600 14px var(--sans);margin:0 0 20px;padding-bottom:10px;border-bottom:1px solid currentColor}}
h4{{font:500 12.5px var(--sans);color:var(--ink3);margin:28px 0 12px}}
.ladder{{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px}}
.ladder li{{display:flex;flex-direction:column;gap:2px}}
.pair{{display:flex;align-items:center;gap:6px;height:56px;margin-bottom:8px}}
.old{{color:var(--ink3);display:flex}}
.arrow{{color:var(--ink3);font-size:12px}}
.ladder b{{font-weight:550;font-size:14.5px}}
.ladder small,.lvrow small{{font:500 12.5px var(--sans);color:var(--ink3)}}
.sizes{{display:flex;flex-direction:column;gap:12px}}
.sz{{display:flex;align-items:center;gap:20px}}.sz span{{width:24px;font:400 11px var(--mono);color:var(--ink3)}}
.badges{{display:flex;flex-wrap:wrap;gap:8px;align-items:center}}.badges+.badges{{margin-top:12px}}
.lv{{display:inline-flex;align-items:center;gap:7px;padding:4px 10px 4px 8px;border-radius:6px;background:var(--wash);font:500 13px/1 var(--sans)}}
.lv.big{{padding:7px 14px 7px 10px;gap:9px;border-radius:8px;font:550 19px/1 var(--sans);letter-spacing:-.02em}}
.rows{{margin-top:20px;border-top:1px solid currentColor}}
.lvrow{{display:grid;grid-template-columns:22px 1fr auto;align-items:center;gap:10px;padding:9px 0 11px;border-top:1px solid var(--line)}}
.lvrow:first-child{{border-top:0}}
.lvrow b{{font-weight:550;font-size:14.5px;display:block;line-height:1.3}}
.lvrow em{{font:500 14px var(--mono);font-style:normal}}
.ramps{{display:grid;grid-template-columns:repeat(3,1fr);gap:20px;margin-top:16px}}
.ramp b{{display:block;font-weight:550;font-size:14px;margin-top:8px}}
.ramp small{{color:var(--ink3);font-size:12.5px}}
.sw{{display:flex;height:28px;border-radius:6px;overflow:hidden;border:1px solid var(--line)}}
.sw i{{flex:1}}
.sec{{margin-top:48px;padding-top:14px;border-top:1px solid var(--ink)}}
.sec h2{{font:600 20px var(--sans);letter-spacing:-.02em;margin:0 0 4px}}
.sec p{{color:var(--ink2);margin:0;max-width:720px}}
@media (max-width:900px){{.grid{{grid-template-columns:1fr}}.ramps{{grid-template-columns:1fr 1fr}}}}
@media (max-width:520px){{.wrap{{padding:28px 16px 48px}}.panel{{padding:16px}}.ladder{{grid-template-columns:repeat(3,1fr);row-gap:20px}}.sz{{gap:12px}}.ramps{{grid-template-columns:1fr}}}}
</style></head><body><main class="wrap">
<h1>Level emblems, colour pass</h1>
<p class="lede">The five level icons redrawn as small filled objects on a 16×16 grid: three to five tones per colour,
edges in the darkest tone of the object's own colour (never black), light from the top left. Current
monochrome icon on the left of each arrow.</p>
<div class="grid">{panel(False)}{panel(True)}</div>
<section class="sec"><h2>Palette</h2><p>Every ramp starts from a colour the site already uses, so the emblems
match the GitHub grid, the LeetCode difficulty bar and the level tints. Blue stays reserved for "you" and #1.</p>
<div class="ramps">{ramp_html}</div></section>
</main></body></html>'''
    open(os.path.join(HERE, "emblems.html"), "w").write(html)
    print("ok")


if __name__ == "__main__":
    main()
