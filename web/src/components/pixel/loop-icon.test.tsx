import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { EMBLEM_ANIM } from "./anim-emblems";
import { EMBLEM_ANIM_LG } from "./anim-emblems-lg";
import { LOOPS } from "./anim-loop";
import { MARK_ANIM } from "./anim-marks";
import { LevelEmblem } from "./emblem";
import { Strip } from "./loop-icon";
import { PixelMark } from "./mark";
import { TICK_GLINT } from "./tick-data";

const css = readFileSync(join(import.meta.dir, "anim-loop.css"), "utf8");
const FRAMES = {
  strong: EMBLEM_ANIM.strong.frames,
  top: EMBLEM_ANIM.top.frames,
  newcomer: EMBLEM_ANIM.newcomer.frames,
  globe: MARK_ANIM.globe.frames,
  claimed: TICK_GLINT.map((layers) => [0, 0, layers] as const),
};

test("each strip is as wide as its pictures, and shows every one of them once, in order, from the still one", () => {
  for (const [name, frames] of Object.entries(FRAMES)) {
    const pictures: number = LOOPS[name as keyof typeof LOOPS];
    expect(pictures).toBe(frames.length + 1);
    const width = css.match(
      new RegExp(
        `\\.px-loop\\[data-anim="${name}"\\] > svg {\\s*--p: calc\\(var\\(--w\\) \\* (\\d+) / (\\d+)\\);\\s*width: calc\\(var\\(--p\\) \\* (\\d+)\\)`,
      ),
    );
    const cells = name === "globe" ? 12 : 16;
    expect(width?.slice(1).map(Number)).toEqual([cells + 2, cells, pictures]);
    const steps = css.split(`@keyframes px-l-${name} {`)[1].split("@key")[0];
    const shown = [...steps.matchAll(/translateX\((0|calc\(.*? -(\d+)\))\)/g)];
    const order = shown.map((m) => Number(m[2] ?? 0));
    expect(order.slice(0, pictures)).toEqual(
      Array.from({ length: pictures }, (_, i) => i),
    );
    // then it is over, or rests on the still one
    expect(order.slice(pictures)).toEqual(order.length > pictures ? [0] : []);
  }
});

test("no frame reaches out of its own picture, where the box would cut it or the next one would show", () => {
  const all = [
    ...Object.entries(FRAMES),
    ...(["strong", "top", "newcomer"] as const).map(
      (n) => [n, EMBLEM_ANIM_LG[n].frames] as const,
    ),
  ];
  for (const [name, frames] of all) {
    const cells = name === "globe" ? 12 : 16;
    for (const [dx, dy, layers] of frames)
      for (const [, d] of layers)
        for (const [, x, y, w] of d.matchAll(/M(\d+) (\d+)h(\d+)/g)) {
          expect(+x + dx).toBeGreaterThanOrEqual(0);
          expect(+x + +w + dx).toBeLessThanOrEqual(cells);
          expect(+y + dy).toBeGreaterThanOrEqual(0);
          expect(+y + dy).toBeLessThan(cells);
        }
  }
});

test("frames stand side by side after the still picture", () => {
  const html = renderToStaticMarkup(<Strip frames={FRAMES.strong} />);
  const at = [...html.matchAll(/translate\((-?\d+) /g)].map((m) => +m[1]);
  expect(at).toEqual(FRAMES.strong.map(([dx], i) => 18 * (i + 1) + dx));
});

test("an emblem in a row carries none of its drawings, and says its level only when asked", () => {
  const named = renderToStaticMarkup(<LevelEmblem level="top" label />);
  expect(named).toContain('role="img" aria-label="Top"');
  expect(named).not.toContain("<path");
  expect(named.match(/<\w/g)?.length).toBe(4);
  const quiet = renderToStaticMarkup(<LevelEmblem level="top" />);
  expect(quiet).toStartWith(
    '<span class="px-loop px-em" data-anim="top" aria-hidden="true"',
  );
  expect(renderToStaticMarkup(<LevelEmblem level="top" still />)).not.toContain(
    "px-loop",
  );
});

// .px-spr has a size of its own for icons that don't say theirs, and would win over the strip's
test("the turning globe keeps the size it is given", () => {
  expect(
    renderToStaticMarkup(<PixelMark name="globe" size={18} loop />),
  ).toStartWith('<span class="px-loop" data-anim="globe" style="--s:18px"');
});
