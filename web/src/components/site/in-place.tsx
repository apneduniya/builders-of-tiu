"use client";

import { Component } from "react";
import { count, figure, written } from "@/lib/figure";

/** What slides, by who it is: a board's rows and level dividers, and the people on the podium. */
const WHO = "li[data-id], li[data-band], li[data-place] > a";
/** What counts. Not a row's rank: its slide already says its place changed. */
const FIGURES = ".px-n, .px-bqv, .px-figs .bq, .px-glance .v";
const ID = "in-place";

const who = (el: HTMLElement) =>
  el.dataset.id ?? el.getAttribute("href") ?? `band-${el.dataset.level}`;
const each = (box: Element, sel: string) => [
  ...box.querySelectorAll<HTMLElement>(sel),
];

/** Figures being counted now, each with a way to stop and put back what React wrote. */
const counting = new Map<Text, () => void>();

type Spot = { x: number; y: number };
type Before = Map<
  Element,
  { spots: Map<string, Spot>; figures: Map<Text, number> }
>;

const spot = (el: Element, box: DOMRect): Spot => {
  const r = el.getBoundingClientRect();
  return { x: r.left - box.left, y: r.top - box.top };
};

function look(where: string): Before {
  const before: Before = new Map();
  for (const box of document.querySelectorAll(where)) {
    const at = box.getBoundingClientRect();
    if (!at.height) continue; // hidden: another list is in its place
    const spots = new Map<string, Spot>();
    // mid-slide, this is where it is seen, so a second release carries on from there
    for (const el of each(box, WHO)) spots.set(who(el), spot(el, at));
    const figures = new Map<Text, number>();
    for (const el of each(box, FIGURES)) {
      for (const text of el.childNodes) {
        const shown = text instanceof Text && figure(text.data);
        if (!shown) continue;
        counting.get(text)?.();
        figures.set(text, shown.value);
      }
    }
    before.set(box, { spots, figures });
  }
  return before;
}

function slide(el: HTMLElement, from: Spot, to: Spot, css: Css) {
  el.dataset.moving = to.y < from.y ? "up" : "down";
  const frames = {
    transform: [`translate(${from.x - to.x}px, ${from.y - to.y}px)`, "none"],
  };
  const opts = { id: ID, duration: css.ms };
  let a: Animation;
  try {
    a = el.animate(frames, { ...opts, easing: css.spring });
  } catch {
    a = el.animate(frames, { ...opts, easing: "ease-out" }); // no linear() easing
  }
  a.onfinish = () => delete el.dataset.moving;
}

function run(text: Text, from: number, ms: number) {
  const final = text.data;
  const to = figure(final);
  if (!to || to.value === from) return;
  let mine = final;
  const show = (n: number) => {
    // React wrote something newer meanwhile: that stays
    if (text.data !== mine) return stop();
    mine = n === to.value ? final : written(n, to.decimals);
    text.data = mine;
    if (n === to.value) counting.delete(text);
  };
  const halt = count(from, to.value, ms, show);
  const stop = () => {
    halt();
    if (text.data === mine) text.data = final;
    counting.delete(text);
  };
  counting.set(text, stop);
  show(from);
}

type Css = { ms: number; spring: string; out: string };

function play(before: Before) {
  const root = getComputedStyle(
    document.querySelector(".px-page") ?? document.body,
  );
  const css: Css = {
    ms: Number.parseFloat(root.getPropertyValue("--px-t-slide")) * 1e3 || 420,
    spring: root.getPropertyValue("--px-spring").trim(),
    out: root.getPropertyValue("--px-ease-out").trim(),
  };
  for (const [box, { spots, figures }] of before) {
    if (!box.isConnected) continue;
    const all = each(box, WHO);
    for (const el of all)
      for (const a of el.getAnimations())
        if (a.id === ID) {
          a.cancel();
          delete el.dataset.moving;
        }
    // every place is read before anything moves, so the page is laid out once
    const at = box.getBoundingClientRect();
    const now = all.map((el) => ({ el, to: spot(el, at), h: el.offsetHeight }));
    const top = -at.top;
    const bottom = top + innerHeight;
    for (const { el, to, h } of now) {
      const from = spots.get(who(el));
      const seen = to.y + h > top && to.y < bottom;
      if (!from) {
        if (seen && spots.size)
          el.animate(
            { opacity: [0, 1] },
            { id: ID, duration: 240, easing: css.out },
          );
        continue;
      }
      if (Math.abs(from.x - to.x) < 1 && Math.abs(from.y - to.y) < 1) continue;
      if (seen) {
        // from far away it comes in at the edge of the screen, not past everything
        const y = to.y + clamp(from.y - to.y, innerHeight);
        slide(el, { x: from.x, y }, to, css);
      } else if (from.y + h > top && from.y < bottom) slide(el, from, to, css);
    }
    for (const [text, from] of figures) {
      const el = text.isConnected && text.parentElement;
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (r.bottom > 0 && r.top < innerHeight) run(text, from, css.ms);
    }
  }
}
const clamp = (n: number, most: number) => Math.max(-most, Math.min(most, n));

type Props = {
  /** What the lists are drawn from. Only a change of this plays: not a filter, not "Show all", not a first load. */
  of: unknown;
  /** The lists it looks after. */
  where: string;
};

/**
 * New numbers take their places in sight: when a release arrives in an open tab, rows slide to their new place and
 * figures count to their new value. It looks at the page just before React changes it and just after, and plays the
 * difference, so rows stay plain HTML. A class, because React offers that "just before" only to classes.
 */
export class InPlace extends Component<Props> {
  getSnapshotBeforeUpdate(was: Props) {
    return was.of === this.props.of ||
      was.of === undefined ||
      document.hidden ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
      ? null
      : look(this.props.where);
  }
  componentDidUpdate(_: Props, __: unknown, before: Before | null) {
    if (before) play(before);
  }
  render() {
    return null;
  }
}
