"""Hover animations for the colour pixel icons (mock, 22 Dec 2026).

After lucide-animated: one short motion per hover, and the motion says what the icon is. Pixel
version: every frame is a whole redrawn map (sprite frames), so nothing ever sits between cells
or rotates off the grid. Frames are made by moving or recolouring parts of the existing maps.
Run: python3 -I anim.py  (writes anim.html next to this file)
"""

import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import brand  # noqa: E402
import emit_ts  # noqa: E402
import gen  # noqa: E402
import parts  # noqa: E402
import tick  # noqa: E402


# ---- grid helpers -------------------------------------------------------------------------
def grid(rows):
    return [list(r) for r in rows]


def rows_of(g):
    return ["".join(r) for r in g]


def move(rows, pick, dx, dy, fill="."):
    """Move the cells for which pick(x, y, ch) is true by (dx, dy); vacated cells get fill(x, y)."""
    g = grid(rows)
    h, w = len(g), len(g[0])
    moved = [(x, y, g[y][x]) for y in range(h) for x in range(w) if pick(x, y, g[y][x])]
    for x, y, _ in moved:
        g[y][x] = fill(x, y) if callable(fill) else fill
    for x, y, ch in moved:
        if 0 <= x + dx < w and 0 <= y + dy < h:
            g[y + dy][x + dx] = ch
    return rows_of(g)


def recolour(rows, pick, to):
    g = grid(rows)
    for y, r in enumerate(g):
        for x, ch in enumerate(r):
            if pick(x, y, ch):
                g[y][x] = to(ch) if callable(to) else to
    return rows_of(g)


# ---- animations ---------------------------------------------------------------------------
# Each entry: (palette, base rows, frames, ms per frame, grid size). Frames play once, in order,
# then the base drawing returns.


def logo():
    pal, rows = brand.MARKS["logo"]
    # bars (cols 0-2 green, 4-6 clay, 8-10 gold) rise from the baseline one cell at a time, left first
    tops = {0: 4, 4: 2, 8: 0}  # top row of each bar
    frames = []
    for t in range(1, 9):
        def cut(x, y, ch, t=t):
            for x0, top in tops.items():
                if x0 <= x <= x0 + 2 and y < 8:
                    grown = max(0, t - (x0 // 4)) * 2  # two rows a frame, each bar one frame behind
                    return y < 8 - grown
            return False
        f = recolour(rows, cut, ".")
        if f != rows:
            frames.append(f)
    return pal, rows, frames, 45, 12


def github():
    pal, rows = brand.MARKS["github"]
    # the cat hops: one cell up, two, one, down (the svg lets it leave its box)
    return pal, rows, [(rows, 0, -1), (rows, 0, -2), (rows, 0, -2), (rows, 0, -1)], 60, 12


def leetcode():
    pal, rows = brand.MARKS["leetcode"]
    # the orange bracket closes in on the grey dash, and the dash steps right: a line of code "runs"
    top = lambda x, y, c: c in "HOD" and y < 5  # noqa: E731
    bot = lambda x, y, c: c in "HOD" and y > 6  # noqa: E731
    squeeze = move(move(rows, top, 0, 1), bot, 0, -1)
    dash = lambda x, y, c: c in "LG"  # noqa: E731
    run = move(squeeze, dash, 1, 0)
    return pal, rows, [squeeze, run, run, squeeze], 70, 12


def linkedin():
    pal, rows = brand.MARKS["linkedin"]
    # the "in" hops inside its tile
    up = move(rows, lambda x, y, c: c == "W", 0, -1, fill="B")
    return pal, rows, [up, up, rows, up], 70, 12


def globe():
    pal, rows = brand.MARKS["globe"]
    inside = lambda x, y: rows[y][x] not in ".O"  # noqa: E731
    land = {(x, y): c for y, r in enumerate(rows) for x, c in enumerate(r) if c in "Gg"}

    def sea(x, y):
        c = rows[y][x]
        if c not in "Gg":
            return c
        return "H" if y <= 2 and x <= 3 else ("D" if x >= 10 else "S")

    frames = []
    for k in range(1, 10):  # land turns west to east, one column a frame, a full turn of 10 columns
        g = [[sea(x, y) if inside(x, y) else rows[y][x] for x in range(12)] for y in range(12)]
        for (x, y), c in land.items():
            nx = 1 + ((x - 1 + k) % 10)
            if inside(nx, y):
                g[y][nx] = "g" if rows[y][nx] == "D" else c
        frames.append(rows_of(g))
    return pal, rows, frames, 50, 12


def event():
    pal, rows = brand.MARKS["event"]
    # the event drops in from above and lands on its day: the calendar gives a cell under it, the event bounces one, and
    # both are back in place. The maps are four rows taller, for the fall.
    blank = recolour(rows, lambda x, y, c: 6 <= x <= 8 and 6 <= y <= 8, ".")

    def day(top, dip=0):
        g = grid(["." * 12] * 4 + blank)
        for y in range(top, top + 3):
            g[y + 4][6:9] = "###"
        return rows_of(g), 0, dip - 4

    return pal, rows, [day(-4), day(-2), day(4), day(7, 1), day(5)], 60, 12


def crown(sm=True):
    pal, rows = emit_ts.SM["top"] if sm else (gen.EMBLEMS["top"]["pal"], gen.EMBLEMS["top"]["map"])
    # a glint sweeps across the gold, top left to bottom right: a white diagonal with a pale gold
    # one trailing it (the gold's own highlight alone was too faint to read)
    pal = {**pal, "w": "#FFFFFF"}
    frames = []
    for k in range(2, 30, 3):
        f = recolour(rows, lambda x, y, c, k=k: c in "HLMD" and x + y == k, "w")
        frames.append(recolour(f, lambda x, y, c, k=k: c in "LMD" and x + y == k - 1, "H"))
    return pal, rows, frames, 40, 16


def flame(sm=True):
    pal, rows = gen.EMBLEMS["strong"]["pal"], gen.EMBLEMS["strong"]["map"]
    # the tip and upper body sway right, then left, while the core flares up a row
    sway = lambda d: move(rows, lambda x, y, c: c != "." and y <= 6, d, 0)  # noqa: E731
    flare = recolour(rows, lambda x, y, c: c == "Y" and y >= 7, "C")
    return pal, rows, [sway(1), flare, sway(-1), flare], 80, 16


def bricks(sm=True):
    pal, rows = emit_ts.SM["builder"] if sm else (gen.CLAY, gen.EMBLEMS["builder"]["map"])
    # the top brick is lifted off and set back down: the builder lays the last brick
    top = lambda x, y, c: c != "." and 2 <= y <= 5  # noqa: E731
    return pal, rows, [move(rows, top, 0, -2), move(rows, top, 0, -2), move(rows, top, 0, -1), rows,
                       move(rows, top, 0, -1)], 60, 16


def sprout(sm=True):
    pal, rows = gen.EMBLEMS["starting"]["pal"], gen.EMBLEMS["starting"]["map"]
    # the leaves push up a cell (the stem stretches), then settle: it grows
    grow = move(rows, lambda x, y, c: c != "." and y <= 7, 0, -1)
    grow = [r if i != 7 else rows[7] for i, r in enumerate(grow)]  # keep the stem joined
    return pal, rows, [grow, grow, rows, grow], 80, 16


def egg(sm=True):
    pal, rows = emit_ts.SM["newcomer"] if sm else (gen.SHELL, gen.EMBLEMS["newcomer"]["map"])
    # it wobbles: the top half leans left, right, left, while the base stays put
    lean = lambda d: move(rows, lambda x, y, c: c != "." and y <= 6, d, 0)  # noqa: E731
    return pal, rows, [lean(-1), lean(1), lean(-1), rows, lean(1)], 70, 16


def claimed():
    return tick.BLUE, tick.TICK, tick.glint(), 40, 16


# ---- what a project is for (the switches on /projects) and the folder ----
def wrench():
    pal, rows = parts.PARTS["wrench"]
    # it swings upright and back, twice: a bolt being turned
    up = [
        "..OO....OO..",
        ".OLO....OMO.",
        ".OLO....OMO.",
        ".OLLOOOOMMO.",
        "..OLLMMMMO..",
        "...OLMMMO...",
        "....OLMO....",
        "....OLMO....",
        "....OLMO....",
        "....OLMO....",
        "....OLMO....",
        "....OOOO....",
    ]
    return pal, rows, [up, up, rows, up], 80, 12


def heart():
    pal, rows = parts.PARTS["heart"]
    # two beats
    small = [
        "............",
        "............",
        "..OOO..OOO..",
        ".OLLMOOMMDO.",
        ".OLMMMMMMDO.",
        ".OMMMMMMMDO.",
        "..OMMMMMDO..",
        "...OMMMDO...",
        "....OMDO....",
        ".....OO.....",
        "............",
        "............",
    ]
    return pal, rows, [small, rows, small, small], 80, 12


def coin():
    pal, rows = parts.PARTS["coin"]
    # it flips once: narrow, on its edge, narrow, face again
    narrow = ["....OOOO....", *["...OHLMDO..."] * 9, "....OOOO....", "." * 12]
    edge = [".....OO.....", *["....OHDO...."] * 9, ".....OO.....", "." * 12]
    return pal, rows, [narrow, edge, edge, narrow], 65, 12


def house():
    pal, rows = parts.PARTS["house"]
    # somebody is home: the window lights up, then the door opens on a lit room
    pal = {**pal, "y": "#FFD84D", "Y": "#FFF3A0"}
    window = recolour(rows, lambda x, y, c: c == "B", "y")
    door = recolour(window, lambda x, y, c: c == "K" and x == 6 or c == "K" and x == 7 and y < 11, "Y")
    return pal, rows, [window, door, door, door, window], 80, 12


def civic():
    pal, rows = parts.PARTS["civic"]
    # its columns go up one after the other
    cols = ((1, 3), (5, 6), (8, 10))
    frames = []
    for n in range(4):
        def cut(x, y, ch, n=n):
            return 5 <= y <= 8 and any(a <= x <= b for a, b in cols[n:])
        frames.append(recolour(rows, cut, "."))
    return pal, rows, frames[:3] + [frames[2]], 80, 12


def book():
    pal, rows = parts.PARTS["book"]
    # it opens, and a page turns
    spread = [
        "............",
        "............",
        "OOOOO..OOOOO",
        "OWWWWOOWWWWO",
        "OWPPWPWWPPWO",
        "OWWWWPWWWWWO",
        "OWPPWPWWPPWO",
        "OWWWWPWWWWWO",
        "OWPPWPWWPPWO",
        "OMMMMOOMMMMO",
        "OOOOOOOOOOOO",
        "............",
    ]
    turn = grid(spread)
    for y in range(2, 9):  # the page, standing
        turn[y][6] = "O" if y == 2 else "W"
        turn[y][7] = "O"
    return pal, rows, [spread, rows_of(turn), spread, spread], 90, 12


def pad():
    pal, rows = parts.PARTS["pad"]
    # one button is pressed, then the other: each lights up and the pad gives a cell
    a = recolour(rows, lambda x, y, c: c == "R", "W")
    b = recolour(rows, lambda x, y, c: c == "Y", "W")
    return pal, rows, [(a, 0, 1), rows, (b, 0, 1), (b, 0, 1)], 75, 12


def palette():
    pal, rows = parts.PARTS["palette"]
    # each blob takes the next one's colour, once round
    ring = "RBYG"
    turn = lambda k: recolour(rows, lambda x, y, c: c in ring, lambda c: ring[(ring.index(c) + k) % 4])  # noqa: E731
    return pal, rows, [turn(1), turn(2), turn(3)], 110, 12


def bulb():
    pal, rows = parts.PARTS["bulb"]
    # it goes out, flickers, and lights up
    pal = {**pal, "x": "#D5DCE3", "y": "#EEF2F5"}
    off = recolour(rows, lambda x, y, c: c in "HLMD", lambda c: "y" if c in "HL" else "x")
    lit = recolour(rows, lambda x, y, c: c in "LM", "H")
    return pal, rows, [off, off, lit, off, lit, lit], 70, 12


def hand():
    pal, rows = parts.PARTS["hand"]
    # it waves: the fingers go over and back, the wrist stays
    lean = lambda d: move(rows, lambda x, y, c: c != "." and y <= 7, d, 0)  # noqa: E731
    return pal, rows, [lean(-1), lean(1), lean(-1), lean(1)], 90, 12


def terminal():
    pal, rows = parts.PARTS["terminal"]
    # something is typed: the prompt stays, the line grows
    typed = lambda n: recolour(rows, lambda x, y, c: y == 8 and x >= 5 + n and c == "W", "M")  # noqa: E731
    return pal, rows, [typed(0), typed(1), typed(2), rows, typed(0)], 80, 12


def robot():
    pal, rows = parts.PARTS["robot"]
    # its lamp goes on, and it looks the other way
    look = [r.replace("WK", "KW") if y == 5 else r for y, r in enumerate(rows)]
    lit = recolour(look, lambda x, y, c: c == "Y", "W")
    shut = recolour(rows, lambda x, y, c: 4 <= y <= 6 and c in "WK", lambda c: "L")
    return pal, rows, [look, lit, look, shut], 90, 12


def bag():
    pal, rows = parts.PARTS["bag"]
    # the handles drop, and are picked up
    down = grid(rows)
    down[0] = ["."] * 12
    down[1], down[2] = list(rows[0]), list(rows[1])
    return pal, rows, [rows_of(down), rows_of(down), rows, rows_of(down)], 85, 12


def bowl():
    pal, rows = parts.PARTS["bowl"]
    # the steam curls
    other = [rows[1], rows[0], rows[1], *rows[3:]]
    return pal, rows, [other, rows, other, other], 110, 12


def pin():
    pal, rows = parts.PARTS["pin"]
    # it lifts and drops into place
    return pal, rows, [(rows, 0, -1), (rows, 0, -1), (rows, 0, 1), rows], 80, 12


def briefcase():
    pal, rows = parts.PARTS["briefcase"]
    # the lid opens on white paper
    lid = move(rows, lambda x, y, c: 1 <= y <= 5, 0, -1)
    lid[5] = "OWWWWWWWWWWO"
    return {**pal, "W": "#FFFFFF"}, rows, [lid, lid, lid], 80, 12


def shield():
    pal, rows = parts.PARTS["shield"]
    # light crosses it
    pal = {**pal, "H": "#E4EBFF"}
    glint = lambda k: recolour(rows, lambda x, y, c: c in "LMD" and k <= x + y <= k + 2, "H")  # noqa: E731
    return pal, rows, [glint(3), glint(7), glint(11), glint(15)], 65, 12


def bubble():
    pal, rows = parts.PARTS["bubble"]
    # someone is typing: each dot goes up in turn
    def up(a):
        g = grid(rows)
        for x in (a, a + 1):
            g[3][x], g[5][x] = "W", "M"
        return rows_of(g)
    return pal, rows, [up(2), up(5), up(8)], 85, 12


def leaf():
    pal, rows = parts.PARTS["leaf"]
    # a breeze: the tip goes over and back, the stem stays
    lean = move(rows, lambda x, y, c: y <= 5, 1, 0)
    return pal, rows, [lean, rows, lean, lean], 100, 12


def note():
    pal, rows = parts.PARTS["note"]
    # two beats
    return pal, rows, [(rows, 0, -1), rows, (rows, 0, -1), (rows, 0, -1)], 85, 12


def ball():
    pal, rows = parts.PARTS["ball"]
    # it bounces: up, down, and lands
    return pal, rows, [(rows, 0, -1), (rows, 0, -2), (rows, 0, -1), (rows, 0, 1)], 65, 12


def label():
    pal, rows = parts.PARTS["tag"]
    # it swings on its string
    return pal, rows, [(rows, 1, 0), rows, (rows, 0, -1), rows], 85, 12


def folder():
    pal, rows = parts.PARTS["projects"]
    # a sheet of work slides up out of it and back. The front starts at row 5
    pal = {**pal, "W": "#FFFFFF", "P": "#D9D1C0"}

    def sheet(top):
        g = grid(["." * 12] * 2 + rows)
        for y in range(top, 5):
            for x in range(2, 10):
                edge = y == top or x in (2, 9)
                g[y + 2][x] = "O" if edge else ("P" if (y - top) == 2 and x < 8 else "W")
        return rows_of(g), 0, -2

    return pal, rows, [sheet(2), sheet(0), sheet(-1), sheet(-1), sheet(1)], 70, 12


ANIMS = {
    "wrench": wrench, "heart": heart, "coin": coin, "house": house, "civic": civic, "book": book, "pad": pad,
    "projects": folder,
    "palette": palette, "bulb": bulb, "hand": hand, "terminal": terminal, "robot": robot, "bag": bag, "bowl": bowl, "pin": pin, "briefcase": briefcase, "shield": shield, "bubble": bubble, "leaf": leaf, "note": note, "ball": ball, "tag": label,
    "logo": logo, "github": github, "leetcode": leetcode, "linkedin": linkedin, "globe": globe,
    "event": event,
    # level emblems: the 16px drawing (sm), as used in the level filter
    "top": crown, "strong": flame, "builder": bricks, "starting": sprout, "newcomer": egg,
    # the claimed tick, after a name (its frames are written by tick.py)
    "claimed": claimed,
}


def paths(pal, rows):
    by = {}
    for y, row in enumerate(rows):
        n = len(row)
        x = 0
        while x < n:
            ch = row[x]
            if ch == ".":
                x += 1
                continue
            end = x
            while end < n and row[end] == ch:
                end += 1
            by.setdefault(pal[ch], []).append(f"M{x} {y}h{end - x}v1h-{end - x}z")
            x = end
    return "".join(f'<path fill="{f}" d="{"".join(d)}"/>' for f, d in by.items()).replace(
        "currentColor", "#111114")


def frame(f):
    """A frame is a map, or (map, dx, dy) to draw it shifted by whole cells."""
    return f if isinstance(f, tuple) else (f, 0, 0)


def frame_g(pal, f, attrs):
    rows, dx, dy = frame(f)
    t = f' transform="translate({dx} {dy})"' if dx or dy else ""
    return f'<g {attrs}{t}>{paths(pal, rows)}</g>'


def anim_svg(key, size):
    pal, rows, frames, ms, n = ANIMS[key]()
    body = f'<g class="b">{paths(pal, rows)}</g>' + "".join(
        frame_g(pal, f, f'class="f" style="--i:{i}"') for i, f in enumerate(frames))
    return (f'<svg class="px-anim" viewBox="0 0 {n} {n}" width="{size}" height="{size}" '
            f'shape-rendering="crispEdges" style="--ms:{ms}ms;--n:{len(frames)}" aria-hidden="true">{body}</svg>')


def strip(key, scale=4):
    """Every frame side by side, for checking the drawing (base first)."""
    pal, rows, frames, ms, n = ANIMS[key]()
    s = n * scale
    cells = [f'<svg viewBox="0 0 {n} {n}" width="{s}" height="{s}" shape-rendering="crispEdges" overflow="visible">'
             f'{frame_g(pal, f, "")}</svg>' for f in [rows, *frames]]
    return f'<div class="strip"><span>{key} · {len(frames)}×{ms}ms</span>{"".join(cells)}</div>'


CSS = """
:root{--ink:#111114;--mute:#6b6b73;--line:#e6e4df;--wash:#f6f5f2}
body{margin:0;padding:20px;font:13px/1.4 ui-sans-serif,system-ui,sans-serif;color:var(--ink);background:#fff}
h2{font-size:13px;margin:22px 0 10px;font-weight:600}
p{margin:0 0 6px;color:var(--mute);max-width:640px}
.row{display:flex;flex-wrap:wrap;gap:8px}
.chip{display:inline-flex;align-items:center;gap:8px;padding:8px 12px;border:1px solid var(--line);border-radius:10px;
  color:inherit;text-decoration:none;background:#fff}
.chip:hover{background:var(--wash)}
.chip.big{padding:12px 16px;font-weight:600}
.strip{display:flex;align-items:center;gap:6px;margin:4px 0}
.strip span{width:170px;flex:none;color:var(--mute);font:11px ui-monospace,monospace}
.strip svg{background:var(--wash);border-radius:4px;image-rendering:pixelated}
svg{display:block;flex:none}
.px-anim{overflow:visible}

/* the animation: frames are hidden; on hover of the link each shows for one slot, base hides meanwhile */
.px-anim .f{visibility:hidden}
@media (hover:hover) and (prefers-reduced-motion:no-preference){
  :is(a,button,label):hover .px-anim .b{animation:px-off calc(var(--ms)*var(--n)) step-end}
  :is(a,button,label):hover .px-anim .f{animation:px-on var(--ms) calc(var(--ms)*var(--i)) step-end}
}
@keyframes px-on{0%,100%{visibility:visible}}
@keyframes px-off{0%,100%{visibility:hidden}}
"""


PIXEL = os.path.join(HERE, "../../web/src/components/pixel")
MARK_KEYS = ("logo", "github", "leetcode", "linkedin", "globe", "event")
PART_KEYS = ("projects", "wrench", "heart", "coin", "house", "civic", "book", "pad",
             "palette", "bulb", "hand", "terminal", "robot", "bag", "bowl", "pin", "briefcase", "shield", "bubble", "leaf", "note", "ball", "tag")
EMBLEM_KEYS = ("top", "strong", "builder", "starting", "newcomer")


def write_ts():
    """Four files, so a page only ships the frames it uses: anim-marks.ts (12-cell brand marks and
    the logo), anim-parts.ts (what a project is for), anim-emblems.ts (the 16px level emblems, for the level filter) and
    anim-emblems-lg.ts (the full emblem drawings, for the big level pill on the profile). Each icon is the
    ms per frame and its frames as [dx, dy, layers]; fills match the static data (CSS variables for
    outlines and brand inks), so dark mode carries over."""
    for fname, const, keys, what, kw in (
        ("anim-marks.ts", "MARK_ANIM", MARK_KEYS, "brand marks and the logo (12-cell grid)", {}),
        ("anim-parts.ts", "PART_ANIM", PART_KEYS, "folder and the switches of /projects (12-cell grid)", {}),
        ("anim-emblems.ts", "EMBLEM_ANIM", EMBLEM_KEYS, "16px level emblems (16-cell grid)", {}),
        ("anim-emblems-lg.ts", "EMBLEM_ANIM_LG", EMBLEM_KEYS,
         "full level emblems, 32px and up (16-cell grid)", {"sm": False}),
    ):
        lines = [
            f"// Hover animations for the {what}: sprite frames that play once,",
            "// generated by design/emblems/anim.py. Do not edit by hand. Each frame is [dx, dy, layers].",
            'import type { Anim } from "./frames";',
            "",
            f"export const {const} = {{",
        ]
        for k in keys:
            pal, _rows, frames, ms, n = ANIMS[k](**kw)
            to_layers = brand.layers if n == 12 else emit_ts.paths
            lines.append(f"  {k}: {{ ms: {ms}, frames: [")
            for f in frames:
                rows, dx, dy = frame(f)
                body = ", ".join(f'["{fl}", "{d}"]' for fl, d in to_layers(pal, rows))
                lines.append(f"    [{dx}, {dy}, [{body}]],")
            lines.append("  ] },")
        lines.append("} as const satisfies Record<string, Anim>;")
        out = os.path.join(PIXEL, fname)
        open(out, "w").write("\n".join(lines) + "\n")
        subprocess.run(["bunx", "biome", "format", "--write", os.path.abspath(out)],
                       cwd=os.path.join(HERE, "../../web"), check=True, stdout=subprocess.DEVNULL)
        print("wrote", fname)


# ---- loops --------------------------------------------------------------------------------
# Some motions are what the thing always does (fire burns, gold catches light, the world turns, an
# egg about to hatch twitches), so they loop: the level emblems wherever they are, the globe only
# on profile links. Actions (laying a brick, a hop) play
# once on hover. key: (ms per frame, cycle ms). A cycle longer than the frames is a rest: shine,
# wait, shine. The base drawing shows in slot 0 and through the rest.
LOOPS = {
    "strong": (110, None),   # fire never stops: frames back to back, a little slower than on hover
    "globe": (150, None),    # one turn in 1.5s, steady
    "top": (40, 3000),       # a glint, then 2.5s of plain gold
    "newcomer": (70, 3700),  # a wobble, then a still egg; 3.7s so it never syncs with the crown
    "claimed": (40, 3000),   # the crown's light: it crosses the tick first, then the crown after it (LEAD)
}
# ms before a loop's first run. The tick's light ends as the crown's begins, so a Top person's name catches one light,
# left to right.
LEAD = {"claimed": 2600}
# empty cells between two pictures of a strip (loop-icon.tsx says why, and has the same number)
GAP = 2


def write_loop_css():
    """anim-loop.css: a looping icon is a strip of its pictures side by side, the base first, seen through a box one
    picture wide (loop-icon.tsx). Per icon: how wide its strip is, and keyframes that move it one picture at a time."""
    out = ["/* Endless loops for hero spots, generated by design/emblems/anim.py. Do not edit by hand.",
           "   Only on .px-loop (loop-icon.tsx): every flame, crown and egg emblem, the claimed tick, and the profile globe;",
           "   nothing under reduced motion. */"]
    counts = {k: len(ANIMS[k]()[2]) for k in LOOPS}
    for k, n in counts.items():
        cells = ANIMS[k]()[4]
        out.append(f'.px-loop[data-anim="{k}"] > svg {{ --p: calc(var(--w) * {cells + GAP} / {cells}); '
                   f'width: calc(var(--p) * {n + 1}); }}')
    out.append("@media (prefers-reduced-motion: no-preference) {")
    keys = []
    for k, (ms, cycle) in LOOPS.items():
        n = counts[k]
        cycle = cycle or ms * (n + 1)
        assert cycle >= ms * (n + 1), k
        wait = f"{LEAD[k]}ms " if k in LEAD else ""
        out.append(f'  .px-loop[data-anim="{k}"] > svg {{ animation: px-l-{k} {cycle}ms step-end {wait}infinite; }}')
        # base, then each frame for one slot, then the base again for the rest of the cycle
        at = [(ms * i, i) for i in range(n + 1)]
        if cycle > ms * (n + 1):
            at.append((ms * (n + 1), 0))
        stops = [(f"{round(t / cycle * 100, 4)}%", i) for t, i in at]
        stops[-1] = (stops[-1][0] + ", 100%", stops[-1][1])
        keys.append((k, stops))
    out.append("}")
    for k, at in keys:
        out.append(f"@keyframes px-l-{k} {{ " + " ".join(
            f"{t} {{ transform: translateX({f'calc(var(--p) * {-i})' if i else 0}); }}" for t, i in at) + " }")
    path = os.path.join(PIXEL, "anim-loop.css")
    open(path, "w").write("\n".join(out) + "\n")
    ts = os.path.join(PIXEL, "anim-loop.ts")
    timing = ", ".join(f'{k}: {{ ms: {ANIMS[k]()[3]}, n: {len(ANIMS[k]()[2])} }}' for k in EMBLEM_KEYS if k not in LOOPS)
    pictures = ", ".join(f"{k}: {n + 1}" for k, n in counts.items())
    open(ts, "w").write(
        "// Which icons loop (see anim-loop.css) and how many pictures each has, its still one included; and the timing of\n"
        "// the 16px emblems that play on hover. Generated by design/emblems/anim.py. The 16px frames themselves live in\n"
        "// the sprite (EmblemFrameSprite).\n"
        + f"export const LOOPS = {{ {pictures} }} as const;\n"
        + "export type LoopName = keyof typeof LOOPS;\n"
        + "export const loops = (name: string): name is LoopName => name in LOOPS;\n"
        + f"export const EMBLEM_TIMING = {{ {timing} }} as const;\n")
    for f in (path, ts):
        subprocess.run(["bunx", "biome", "format", "--write", os.path.abspath(f)],
                       cwd=os.path.join(HERE, "../../web"), check=True, stdout=subprocess.DEVNULL)
    print("wrote anim-loop.css, anim-loop.ts")


def main():
    write_ts()
    write_loop_css()
    links = [("github", "apneduniya"), ("leetcode", "apneduniya"), ("linkedin", "LinkedIn"),
             ("globe", "boogles.dev")]
    levels = [("top", "Top"), ("strong", "Strong"), ("builder", "Builder"), ("starting", "Starting"),
              ("newcomer", "Newcomer")]
    html = [
        "<!doctype html><meta charset=utf-8><title>Icon motion</title><style>", CSS, "</style>",
        "<h2>Logo (header link, 24px)</h2><div class=row>",
        f'<a class="chip big" href="#">{anim_svg("logo", 24)}Builders of TIU</a></div>',
        "<h2>Profile links (18px)</h2><div class=row>",
        *[f'<a class=chip href="#">{anim_svg(k, 18)}{t}</a>' for k, t in links],
        "</div><h2>Level filter (16px) and at 32px</h2><div class=row>",
        *[f'<label class=chip>{anim_svg(k, 16)}{t}</label>' for k, t in levels],
        "</div><div class=row style=margin-top:8px>",
        *[f'<label class=chip>{anim_svg(k, 32)}{t}</label>' for k, t in levels],
        "</div><h2>Frames (base first)</h2>",
        *[strip(k) for k in ANIMS],
    ]
    open(os.path.join(HERE, "anim.html"), "w").write("".join(html))
    print("wrote anim.html")


if __name__ == "__main__":
    main()
