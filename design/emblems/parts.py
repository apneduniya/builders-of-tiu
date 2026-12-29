"""Score-part icons in colour, on the 12-cell glyph grid (12-unit viewBox), shown at 18 and 24px.

Each part is a small filled object; its colour says something real, never decoration:
  projects   folder        manila (a folder of work)
  outside    merge         GitHub's merged-PR purple
  consistency calendar     a week of GitHub contribution greens
  impact     star          GitHub-star gold (the crown's ramp)
  breadth    stacked tiles three language colours (GitHub's JavaScript, Python, HTML)
  shipping   parcel        cardboard with tape and a label: shipped
  tenure     clock         brass rim, cream face
  solved     check badge   LeetCode easy teal
  rating     three bars    LeetCode easy, medium, hard
  contests   trophy        gold
  recency    bolt          LeetCode medium amber
The settings page's own things (a class, a department, leaving) follow the same rules:
  cap        mortarboard   ink cloth, gold tassel
  book       textbook      blue cloth
  bin        dustbin       the brick's clay
What a project is for (the switches on /projects), beside the book for study;
none is ink, because the chosen switch is:
  wrench     spanner       steel
  heart      heart         red, for health
  coin       rupee coin    gold
  house      house         clay roof, cream walls: everyday life
  civic      public hall   green stone: public good
  pad        game pad      violet: games
  palette    paint palette fun and creative
  terminal   command line  developer tools
  robot      robot         AI
  briefcase  briefcase     leather: work
  bag        shopping bag  teal
  ball       tennis ball   sports and fitness
  bowl       a hot meal    food
  pin        map pin       travel
  bubble     speech bubble community
  leaf       leaf          nature
  shield     shield        safety
  note       music note    music and video
  tag        blank label   steel: a tag someone wrote themselves
What people say with a cheer, beside the wrench (useful) and the palette (great design):
  bulb       light bulb    clever idea
  hand       raised hand   I'd like to help
Edges use the darkest tone of the object's own colour, light from the top left (as the emblems).
Near-black and white fills read CSS variables so a dark theme can swap them.
Run: python3 -I parts.py  (writes web/src/components/pixel/parts-data.ts and parts.html)
"""

import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from brand import layers  # noqa: E402

OUT = os.path.join(HERE, "../../web/src/components/pixel/parts-data.ts")

GOLD = {"O": "#7A4A00", "D": "#C98A00", "M": "#FFB700", "L": "#FFD84D", "H": "#FFF3A0"}
PAPER = "var(--pt-paper, #FFFFFF)"
INK = "var(--pt-ink, #1F2328)"


def tiles():
    """Three overlapping language tiles, back to front."""
    g = [["."] * 12 for _ in range(12)]
    for x0, (o, l, m) in ((0, "aAb"), (3, "cCd"), (6, "eEf")):
        for y in range(x0, x0 + 6):
            for x in range(x0, x0 + 6):
                edge = x in (x0, x0 + 5) or y in (x0, x0 + 5)
                g[y][x] = o if edge else (l if y == x0 + 1 or x == x0 + 1 else m)
    return ["".join(r) for r in g]


PARTS = {
    "projects": ({"O": "#7A4E0E", "D": "#D99A2B", "M": "#F2BE4F", "L": "#FFDC8A"}, [
        "............",
        "............",
        ".OOOO.......",
        "OLLLLOOOOOO.",
        "OLLLLLLLLLLO",
        "OOOOOOOOOOOO",
        "OLLLLLLLLLLO",
        "OMMMMMMMMMMO",
        "OMMMMMMMMMDO",
        "OMMMMMMMMMDO",
        "ODDDDDDDDDDO",
        "OOOOOOOOOOOO",
    ]),
    "outside": ({"O": "#3E1F7A", "D": "#6639BA", "M": "#8250DF", "L": "#C297FF"}, [
        "OOOO........",
        "OLMO........",
        "OMDO........",
        "OOOO........",
        ".LMMM...OOOO",
        ".LM.MMM.OLMO",
        ".LM...MMOMDO",
        ".LM.....OOOO",
        "OOOO........",
        "OLMO........",
        "OMDO........",
        "OOOO........",
    ]),
    "consistency": ({"O": "var(--pt-frame, #3B4048)", "R": "#30A14E", "W": PAPER,
                     "a": "#9BE9A8", "b": "#40C463", "c": "#216E39", "d": "#30A14E"}, [
        "..O.....O...",
        ".OOOOOOOOOO.",
        ".ORRRRRRRRO.",
        ".OWWWWWWWWO.",
        ".OaaWbbWccO.",
        ".OaaWbbWccO.",
        ".OWWWWWWWWO.",
        ".OccWaaWddO.",
        ".OccWaaWddO.",
        ".OWWWWWWWWO.",
        ".OOOOOOOOOO.",
        "............",
    ]),
    "impact": (GOLD, [
        ".....OO.....",
        ".....OO.....",
        "....OHLO....",
        "....OLMO....",
        "OOOOOLMMOOOO",
        "OHLLLLMMMMDO",
        ".OLLMMMMMDO.",
        "..OMMMMMDO..",
        "..OMMMDDMO..",
        ".OMMDOODMDO.",
        ".OMDO..ODDO.",
        ".OOO....OOO.",
    ]),
    "breadth": ({"a": "#8A7D10", "A": "#FFF59A", "b": "#F1E05A",
                 "c": "#1B3D5C", "C": "#6FA3D2", "d": "#3572A5",
                 "e": "#7A2410", "E": "#F28A6B", "f": "#E34C26"}, tiles()),
    "shipping": ({"O": "#5C3A1A", "D": "#A56A2C", "M": "#C98A45", "L": "#E0AE6E",
                  "T": "#F2DDB0", "W": PAPER}, [
        "............",
        "OOOOOOOOOOOO",
        "OLLLLTTLLLLO",
        "OMMMMTTMMMMO",
        "OOOOOOOOOOOO",
        "OMMMMTTMMMDO",
        "OMMMMTTMMMDO",
        "OMMMMTTMMMDO",
        "OMMMMMMMMMDO",
        "OMWWWMMMMMDO",
        "ODDDDDDDDDDO",
        "OOOOOOOOOOOO",
    ]),
    "tenure": ({"O": "#7A4A00", "L": "#FAF7F0", "D": "#D9D1C0", "K": INK}, [
        "...OOOOOO...",
        "..OLLLLLLO..",
        ".OLLLKLLLLO.",
        "OLLLLKLLLLDO",
        "OLLLLKLLLLDO",
        "OLLLLKKKLLDO",
        "OLLLLLLLLLDO",
        "OLLLLLLLLLDO",
        ".OLLLLLLLDO.",
        "..ODDDDDDO..",
        "...OOOOOO...",
        "............",
    ]),
    "solved": ({"O": "#0A5554", "D": "#0E7C7B", "M": "#1CBBBA", "L": "#6FE0DF", "W": "#FFFFFF"}, [
        "...OOOOOO...",
        "..OLLMMMMO..",
        ".OLMMMMMMMO.",
        "OLMMMMMMMWDO",
        "OMMMMMMMWWDO",
        "OMWMMMMWWMDO",
        "OMWWMMWWMMDO",
        "OMMWWWWMMMDO",
        ".OMMWWMMMDO.",
        "..ODMMMMDO..",
        "...OOOOOO...",
        "............",
    ]),
    "rating": ({"t": "#0A5554", "1": "#6FE0DF", "2": "#1CBBBA",
                "y": "#7A5200", "3": "#FFD866", "4": "#FFB700",
                "r": "#7A1410", "5": "#FF8A8A", "6": "#F63737"}, [
        "........rrrr",
        "........r56r",
        "........r56r",
        "....yyyyr56r",
        "....y34yr56r",
        "....y34yr56r",
        "tttty34yr56r",
        "t12ty34yr56r",
        "t12ty34yr56r",
        "t12ty34yr56r",
        "ttttyyyyrrrr",
        "............",
    ]),
    "contests": (GOLD, [
        "..OOOOOOOO..",
        "OOOHLLLMMOOO",
        "O.OLLLMMMO.O",
        "O.OLLMMMDO.O",
        ".OOLMMMMDOO.",
        "...OMMMDO...",
        "....OMDO....",
        "....OMDO....",
        "....OMDO....",
        "...OOOOOO...",
        "...OLMMDO...",
        "..OOOOOOOO..",
    ]),
    "recency": ({"O": "#7A4A00", "D": "#D99000", "M": "#FFB700", "L": "#FFE08A"}, [
        "......OOOO..",
        ".....OLLMO..",
        "....OLLMO...",
        "...OLLMO....",
        "..OLMMOOOO..",
        ".OLMMMMMMO..",
        ".OOOOMMMO...",
        "....OMMO....",
        "...OMMO.....",
        "..OMDO......",
        "..ODO.......",
        "..OO........",
    ]),
    "cap": ({"O": "#1B1D26", "D": "#2F3342", "M": "#474D63", "L": "#737B96", "G": "#E6B73A", "g": "#B8871C"}, [
        "............",
        ".....OO.....",
        "...OOLLOO...",
        ".OOLLLMMMOO.",
        "OLLLMMMMMMGO",
        ".OOMMMMMOOG.",
        "..OOOMOOO.G.",
        "..OLMOMMO.G.",
        "..OLMMMDO.g.",
        "..OLMMMDO.g.",
        "...OOOOO....",
        "............",
    ]),
    "book": ({"O": "#16314F", "D": "#25558A", "M": "#3572A5", "L": "#7FB0DA", "W": PAPER, "P": "#D9D1C0"}, [
        "..OOOOOOOO..",
        ".OLMMMMMMDO.",
        ".OLMWWWWMDO.",
        ".OLMWWWWMDO.",
        ".OLMMMMMMDO.",
        ".OLMMMMMMDO.",
        ".OLMMMMMMDO.",
        ".OLMMMMMMDO.",
        ".OLDDDDDDDO.",
        ".OPWWWWWWWO.",
        ".OOOOOOOOOO.",
        "............",
    ]),
    "bin": ({"O": "#5A2416", "D": "#9C3F27", "M": "#C9573A", "L": "#E8896A"}, [
        "....OOOO....",
        "....O..O....",
        ".OOOOOOOOOO.",
        ".OLLLMMMMDO.",
        ".OOOOOOOOOO.",
        "..OLMMMMDO..",
        "..OLOMOMDO..",
        "..OLOMOMDO..",
        "..OLOMOMDO..",
        "..OLMMMMDO..",
        "..OOOOOOOO..",
        "............",
    ]),
    "wrench": ({"O": "#2F3A47", "M": "#8FA3B5", "L": "#D5E0EA", "D": "#66788A"}, [
        ".......OOO..",
        "......OLLO..",
        "......OLO..O",
        "......OLO.OO",
        "......OLLOMO",
        ".....OLMMMMO",
        "....OLMMMOO.",
        "...OLMMOO...",
        "..OLMMO.....",
        ".OLMMO......",
        "OLMDO.......",
        "OOOO........",
    ]),
    "heart": ({"O": "#7A1230", "D": "#C22B50", "M": "#EC4B70", "L": "#FFB3C4"}, [
        "............",
        ".OOO....OOO.",
        "OLLMO..OMMMO",
        "OLMMMOOMMMDO",
        "OLMMMMMMMMDO",
        "OMMMMMMMMMDO",
        ".OMMMMMMMDO.",
        "..OMMMMMDO..",
        "...OMMMDO...",
        "....OMDO....",
        ".....OO.....",
        "............",
    ]),
    "coin": (GOLD, [
        "...OOOOOO...",
        "..OHLLLLMO..",
        ".OHOOOOOODO.",
        "OHLLLLOLLMDO",
        "OLLOOOOOOMDO",
        "OLLLLLOLMMDO",
        "OLLOOOOLMMDO",
        "OLLLOOLMMMDO",
        ".OLLLOOMMDO.",
        "..OMMMOODO..",
        "...OOOOOO...",
        "............",
    ]),
    "house": ({"O": "#4A2A1E", "R": "#C9573A", "r": "#E8896A", "W": "#FFF3DC", "D": "#E3CDA4", "B": "#6FB7E8", "K": "#8A5A34"}, [
        "............",
        ".....OO.....",
        "....OrRO....",
        "...OrRRRO...",
        "..OrRRRRRO..",
        ".OrRRRRRRRO.",
        "OOOOOOOOOOOO",
        ".OWWWWWWWDO.",
        ".OWBBWKKWDO.",
        ".OWBBWKKWDO.",
        ".OWWWWKKWDO.",
        ".OOOOOOOOOO.",
    ]),
    "civic": ({"O": "#1F4D3A", "M": "#4FA57C", "L": "#BFE8D2"}, [
        "............",
        ".....OO.....",
        "...OOLLOO...",
        ".OOLLLLMMOO.",
        "OOOOOOOOOOOO",
        ".OLO.LM.OMO.",
        ".OLO.LM.OMO.",
        ".OLO.LM.OMO.",
        ".OLO.LM.OMO.",
        "OOOOOOOOOOOO",
        "OLLLLLLMMMMO",
        "OOOOOOOOOOOO",
    ]),
    "pad": ({"O": "#352063", "M": "#7C5AD6", "L": "#B59CF5", "W": "#FFFFFF", "R": "#FF7A6B", "Y": "#FFD84D"}, [
        "............",
        "............",
        "..OOOOOOOO..",
        ".OLLLLLLLMO.",
        "OLLWLLLLLRMO",
        "OLWWWLLLLMMO",
        "OLLWLLLYLMMO",
        "OLLLLLLMMMMO",
        "OMMMMOOMMMMO",
        "OMMMO..OMMMO",
        ".OOO....OOO.",
        "............",
    ]),
    "palette": ({"O": "#6B4420", "W": "#F0CB98", "R": "#EC4B70", "B": "#2F9FE0", "G": "#30A14E", "Y": "#FFB700"}, [
        "...OOOOOO...",
        ".OOWWWWWWOO.",
        ".OWRRWWBBWO.",
        "OWWRRWWBBWWO",
        "OWWWWWWWWWWO",
        "OGGWWWWWYYWO",
        "OGGWWWWWYYWO",
        "OWWWWWOOOOO.",
        ".OWWWWO.....",
        ".OOWWWWO....",
        "...OOOOO....",
        "............",
    ]),
    "bulb": ({"O": "#7A4A00", "D": "#E09A00", "M": "#FFC93A", "L": "#FFE27A", "H": "#FFFBE0", "S": "#B4C0CC", "s": "#7E8B99"}, [
        "....OOOO....",
        "..OOHLLMOO..",
        ".OHHLLLLMMO.",
        ".OHLLLLLLMO.",
        ".OLLLLLLMMO.",
        ".OLLLLLLMDO.",
        "..OLLLLMDO..",
        "...OLLMDO...",
        "...OSSSSO...",
        "...OssssO...",
        "...OSSSSO...",
        "....OOOO....",
    ]),
    "hand": ({"O": "#7A4A00", "M": "#FFC93A", "D": "#E09A00", "S": "#2F5BEA"}, [
        "....OOOOO...",
        "..OOOMOMOOO.",
        "..OMOMOMOMO.",
        "..OMOMOMOMO.",
        "OOOMOMOMOMO.",
        "OMMOMMMMMMO.",
        "OOMMMMMMMDO.",
        ".OOMMMMMMDO.",
        "..OMMMMMDDO.",
        "...OMMMDDO..",
        "...OSSSSSO..",
        "...OOOOOOO..",
    ]),
    "terminal": ({"O": "#1D4468", "L": "#8CC3EC", "M": "#3B82C4", "D": "#2C6BA6", "W": "#FFFFFF", "R": "#FF7A6B", "Y": "#FFD84D"}, [
        "............",
        "OOOOOOOOOOOO",
        "OLRLYLLLLLLO",
        "OOOOOOOOOOOO",
        "OMWMMMMMMMMO",
        "OMMWMMMMMMMO",
        "OMMMWMMMMMMO",
        "OMMWMMMMMMMO",
        "OMWMMWWWMMDO",
        "OMMMMMMMMDDO",
        "OOOOOOOOOOOO",
        "............",
    ]),
    "robot": ({"O": "#12505A", "L": "#A6E6EC", "M": "#4FBAC6", "D": "#2F96A3", "W": "#FFFFFF", "K": "#12505A", "Y": "#FFB700"}, [
        ".....YY.....",
        ".....OO.....",
        "..OOOOOOOO..",
        ".OLLLLLLLMO.",
        "OOLWWLLWWMOO",
        "OMLWKLLWKMDO",
        "OMLWWLLWWMDO",
        "OOLLLLLLMMOO",
        ".OLMKKKKMDO.",
        ".OMMMMMMDDO.",
        "..OOOOOOOO..",
        "............",
    ]),
    "bag": ({"O": "#0B4F47", "L": "#7FDDCF", "M": "#1FAF9C", "D": "#168878"}, [
        "...OOOOOO...",
        "..OO....OO..",
        "..O......O..",
        "OOOOOOOOOOOO",
        "OLLOMMMMOMDO",
        "OLLMMMMMMMDO",
        "OLMMMMMMMMDO",
        "OLMMMMMMMMDO",
        "OLMMMMMMMMDO",
        "OLMMMMMMMDDO",
        "ODDDDDDDDDDO",
        "OOOOOOOOOOOO",
    ]),
    "bowl": ({"O": "#7A2E12", "L": "#FFB08A", "M": "#EE7440", "D": "#C95526", "W": "#FFF3DC", "Y": "#FFC93A", "G": "#40B45A", "S": "#A9B8C6"}, [
        "...S...S....",
        "....S...S...",
        "...S...S....",
        "............",
        "OOOOOOOOOOOO",
        "OWWYYWWGGWWO",
        "OOOOOOOOOOOO",
        "OLLMMMMMMMDO",
        ".OLMMMMMMDO.",
        "..OMMMMMDO..",
        "...OOOOOO...",
        "............",
    ]),
    "pin": ({"O": "#7A1F1A", "L": "#FF9C8F", "M": "#EF5A48", "D": "#C43E2E", "W": "#FFFFFF"}, [
        "............",
        "...OOOOOO...",
        "..OLLMMMMO..",
        ".OLLMWWMMDO.",
        ".OLMWWWWMDO.",
        ".OMMWWWWMDO.",
        ".OMMMWWMMDO.",
        "..OMMMMMDO..",
        "...OMMMDO...",
        "....OMDO....",
        ".....OO.....",
        "............",
    ]),
    "briefcase": ({"O": "#54331A", "L": "#D9A36A", "M": "#B0713A", "D": "#8C562A", "G": "#FFC93A"}, [
        "............",
        "...OOOOOO...",
        "...O....O...",
        "OOOOOOOOOOOO",
        "OLLLLLLLLMMO",
        "OLMMMMMMMMDO",
        "OOOOOGGOOOOO",
        "OLMMMGGMMMDO",
        "OLMMMMMMMMDO",
        "OMMMMMMMMDDO",
        "OOOOOOOOOOOO",
        "............",
    ]),
    "shield": ({"O": "#1E2F73", "L": "#9DB4FF", "M": "#4D6FEA", "D": "#3653C4", "W": "#FFFFFF"}, [
        ".....OO.....",
        ".OOOOLMOOOO.",
        ".OLLLLMMMMO.",
        ".OLLLMMMWMO.",
        ".OLLLMMWWDO.",
        ".OLWLMWWMDO.",
        ".OLWWWWMMDO.",
        ".OLMWWMMMDO.",
        "..OLMMMMDO..",
        "...OLMMDO...",
        "....OMDO....",
        ".....OO.....",
    ]),
    "bubble": ({"O": "#7A3512", "L": "#FFC79E", "M": "#FF9A52", "D": "#E37A2F", "W": "#FFFFFF"}, [
        "............",
        ".OOOOOOOOOO.",
        "OLLLLLLLLLMO",
        "OLMMMMMMMMDO",
        "OMWWMWWMWWDO",
        "OMWWMWWMWWDO",
        "OMMMMMMMMMDO",
        "OMMMMMMMMDDO",
        ".OOOMMOOOOO.",
        "...OMDO.....",
        "...OOO......",
        "............",
    ]),
    "leaf": ({"O": "#1C5230", "L": "#B4EBA0", "M": "#5DBB5A", "D": "#3E9444"}, [
        "............",
        "......OOOOO.",
        "....OOMMLMO.",
        "...OMMMLMMO.",
        "..OMLMLMMMO.",
        "..OMLLMMMDO.",
        ".OMMLMMMDO..",
        ".OMLLLMDDO..",
        ".OLMMMDDO...",
        ".OOOOOOO....",
        "OO..........",
        "............",
    ]),
    "note": ({"O": "#6B1450", "L": "#FFA8DC", "M": "#E0529C", "D": "#B83A7C"}, [
        "............",
        "...OOOOOOOO.",
        "...OLLLLLMO.",
        "...OMMMMMMO.",
        "...OMOOOOMO.",
        "...OMO..OMO.",
        "...OMO..OMO.",
        ".OOOMOOOOMO.",
        "OLLMMOLMMMO.",
        "OMMMDOMMMDO.",
        ".OOOO.OOOO..",
        "............",
    ]),
    "ball": ({"O": "#4F6212", "L": "#EAF7A0", "M": "#C3DE3C", "D": "#9DB826", "W": "#FFFFFF"}, [
        "...OOOOOO...",
        "..OWLLLMWO..",
        ".OLWLLMMWMO.",
        "OLLLWMMWMMDO",
        "OLLLWMMWMMDO",
        "OLLLWMMWMMDO",
        "OLLMWMMWMMDO",
        "OLMMWMMWMDDO",
        ".OMWMMMMWDO.",
        "..OWMMMDWO..",
        "...OOOOOO...",
        "............",
    ]),
    "tag": ({"O": "#3D4757", "L": "#DCE4EE", "M": "#A9B8C9", "D": "#8292A6", "W": "#FFFFFF"}, [
        "............",
        "OOOOOOO.....",
        "OLLLLLMO....",
        "OLOOLLMMO...",
        "OLOOLMMMMO..",
        "OLLLLMMMMMO.",
        "OLLLMMMMMMDO",
        "OLMMMMMMMDO.",
        ".OMMMMMMDO..",
        "..OMMMMDO...",
        "...OMMDO....",
        "....OOO.....",
    ]),
}


def main():
    lines = [
        "// Score-part icons in colour on the 12-cell glyph grid (12-unit viewBox), generated by",
        "// design/emblems/parts.py. Do not edit by hand. --pt-paper/--pt-ink/--pt-frame swap in a dark theme.",
        "type Layer = readonly [fill: string, d: string];",
        "export const PARTS = {",
    ]
    for k, (pal, rows) in PARTS.items():
        for ch in set("".join(rows)) - {"."}:
            assert ch in pal, (k, ch)
        lines.append(f"  {k}: [")
        for f, d in layers(pal, rows):
            lines.append(f'    ["{f}", "{d}"],')
        lines.append("  ],")
    lines.append("} as const satisfies Record<string, readonly Layer[]>;")
    lines.append("export type PartKey = keyof typeof PARTS;")
    open(OUT, "w").write("\n".join(lines) + "\n")
    subprocess.run(["bunx", "biome", "format", "--write", os.path.abspath(OUT)],
                   cwd=os.path.join(HERE, "../../web"), check=True, stdout=subprocess.DEVNULL)

    def svg(k, size):
        pal, rows = PARTS[k]
        p = "".join(f'<path fill="{f}" d="{d}"/>' for f, d in layers(pal, rows))
        return f'<svg viewBox="0 0 12 12" width="{size}" height="{size}" shape-rendering="crispEdges">{p}</svg>'
    cells = "".join(f'<div>{svg(k, 18)}{svg(k, 24)}{svg(k, 72)}<span>{k}</span></div>' for k in PARTS)
    html = ('<body style="margin:0;padding:16px;font:11px sans-serif;display:flex;gap:18px;flex-wrap:wrap;background:#fff">'
            + cells + '<style>div{display:flex;flex-direction:column;gap:6px;align-items:center}</style></body>')
    open(os.path.join(HERE, "parts.html"), "w").write(html)
    print("wrote parts-data.ts")


if __name__ == "__main__":
    main()
