"""Level emblems, colour pass (mock, 22 Dec 2026).

16x16 pixel maps -> SVG (one path per colour, crisp edges). Ramps come from tokens the site already
uses (LEVEL_TINT, LeetCode medium/hard, GitHub greens), so the emblems belong to this site and not to
any reference. Run: python3 -I gen.py  (writes svg/ next to this file).
"""

import os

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


def main():
    os.makedirs(os.path.join(HERE, "svg"), exist_ok=True)
    for k in EMBLEMS:
        open(os.path.join(HERE, "svg", f"{k}.svg"), "w").write(svg(k))
        open(os.path.join(HERE, "svg", f"{k}-dark.svg"), "w").write(svg(k, dark=True))
    print("ok")


if __name__ == "__main__":
    main()
