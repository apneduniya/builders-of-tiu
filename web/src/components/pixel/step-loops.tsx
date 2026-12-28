"use client";

// Runs the page's endless pixel loops (flame, crown and egg emblems, the globe, the sleeping cat) at the cost of their
// pictures, not of the screen's refresh.
//
// An icon is only its first picture until it comes on screen (.px-loop in pixel.css). Then its CSS animation begins: a strip
// of its pictures that moves one along at each step (loop-icon.tsx). Chrome moves a painted strip without the page's main
// thread, so there it runs on, and ends when the icon leaves the screen. Safari works out styles on every refresh for
// as long as such an animation runs, so there, and wherever we can't tell, this takes it over: paused, then moved along only
// when its next picture is due, and only while on screen. So it does everywhere with the loops that show and hide their
// parts, like the cat. The CSS stays the one source of what loops and when, so new loops need nothing here, and without
// this script they simply run as CSS.
import { useEffect } from "react";
import { InlineScript } from "@/components/site/inline-script";
import { due, type Steps } from "./step-clock";

// Before the first picture is drawn, while the server's HTML is read. If the script below never starts, all of them loop
// as plain CSS after a while.
const HOLD = `(function(h){h.setAttribute("data-loops","held");window.__loops=setTimeout(function(){h.removeAttribute("data-loops")},8000)})(document.documentElement)`;
declare global {
  interface Window {
    __loops?: number;
  }
}

/** Chrome and the browsers made from it: the only ones that move a strip in steps off the main thread */
const movesItself = () => "userAgentData" in navigator;

type Loop = Steps & { animation: Animation; shown: string | null };

/** an endless animation that only ever jumps between pictures, or null for any other kind */
function stepped(animation: Animation, now: number): Loop | null {
  const effect = animation.effect;
  if (!(effect instanceof KeyframeEffect)) return null;
  const { iterations, duration, delay = 0 } = effect.getTiming();
  if (iterations !== Infinity || typeof duration !== "number" || !duration)
    return null;
  const steps: Loop["steps"] = [];
  for (const k of effect.getKeyframes()) {
    const { offset, computedOffset, easing, composite, ...look } = k;
    if (computedOffset === 1) continue;
    if (!easing.startsWith("step")) return null;
    const seen = JSON.stringify(look);
    if (steps.at(-1)?.look !== seen)
      steps.push({ at: Math.round(computedOffset * duration), look: seen });
  }
  if (steps[0]?.at !== 0) return null;
  // Icons go by the page's clock, not by when each began, which keeps the whole page together: every tick catches the light
  // at once, however far down it came on screen.
  // The parts of any other drawing start on the same frame, and one clock reading for all keeps them on one zero.
  const zero = effect.target?.closest(".px-loop")
    ? 0
    : (animation.startTime ?? now - Number(animation.currentTime ?? 0));
  return {
    animation,
    zero: Math.round(Number(zero)),
    delay,
    length: duration,
    steps,
    shown: null,
  };
}

export function StepLoops() {
  useEffect(() => {
    window.clearTimeout(window.__loops);
    if (!document.getAnimations || typeof KeyframeEffect === "undefined") {
      document.documentElement.removeAttribute("data-loops");
      return;
    }
    // if this starts so late that HOLD let the loops go, they wait for the screen again
    document.documentElement.setAttribute("data-loops", "held");
    const homes = new WeakMap<Element, Set<Loop>>();
    const taken = new WeakSet<Animation>();
    const onScreen = new Set<Element>();
    let timer = 0;

    const tick = () => {
      timer = 0;
      if (document.hidden) return;
      const now = performance.now();
      let next = Infinity;
      for (const home of onScreen)
        for (const loop of homes.get(home) ?? []) {
          // its element is gone or hidden, or motion was turned off: the browser has dropped it
          if (loop.animation.playState === "idle") {
            homes.get(home)?.delete(loop);
            continue;
          }
          // pictures due within half a refresh change together
          const { look, wait, time } = due(loop, now + 8);
          if (look !== null && look !== loop.shown) {
            loop.shown = look;
            loop.animation.currentTime = time;
          }
          next = Math.min(next, wait);
        }
      if (next < Infinity) timer = window.setTimeout(tick, Math.max(8, next));
    };
    const wake = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(tick, 0);
    };

    const take = (animations: Animation[]) => {
      const now = Number(document.timeline.currentTime);
      for (const animation of animations) {
        if (taken.has(animation)) continue;
        const loop = stepped(animation, now);
        const target = (animation.effect as KeyframeEffect | null)?.target;
        const home =
          target?.closest(".px-loop") ?? target?.closest("svg") ?? target;
        if (!loop || !home) continue;
        taken.add(animation);
        animation.pause();
        const loops = homes.get(home);
        if (loops) loops.add(loop);
        else {
          homes.set(home, new Set([loop]));
          sight.observe(home);
        }
      }
      // at once: what the browser would draw until then is the parts as they began
      window.clearTimeout(timer);
      tick();
    };

    // The strips Chrome moves. Every round of a CSS animation ends in an event, which wakes the page's main thread since React
    // listens for them all; an animation begun here has none. So it takes the steps over from the CSS one.
    const alone = movesItself();
    const running = new Map<Element, Animation>();
    const stop = (icon: Element) => {
      running.get(icon)?.cancel();
      running.delete(icon);
    };
    const letRun = (css: Animation) => {
      const { effect } = css;
      if (!(css instanceof CSSAnimation && effect instanceof KeyframeEffect))
        return;
      const icon = effect.target?.closest(".px-loop");
      if (!icon) return;
      stop(icon);
      const loop = effect.target?.animate(
        effect.getKeyframes() as unknown as Keyframe[],
        effect.getTiming(),
      );
      if (!loop) return;
      loop.startTime = 0; // on the page's clock, as in stepped()
      running.set(icon, loop);
      css.cancel();
    };

    // icons whose loops begin now: all of them first, then their animations, so the browser works out the styles once
    const begun = new Set<Element>();
    let beginning = 0;
    const begin = (icon: Element) => {
      begun.add(icon);
      beginning ||= window.setTimeout(() => {
        beginning = 0;
        for (const icon of begun) icon.setAttribute("data-on", "");
        const loops = [...begun].flatMap((i) =>
          i.getAnimations({ subtree: true }),
        );
        begun.clear();
        if (alone) for (const loop of loops) letRun(loop);
        else take(loops);
      });
    };
    // the CSS one would end by itself; when motion is wanted again, the CSS begins new ones
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onCalm = () => {
      if (calm.matches) for (const icon of running.keys()) stop(icon);
      else
        for (const icon of onScreen) if (icon.matches(".px-loop")) begin(icon);
    };
    calm.addEventListener("change", onCalm);

    const sight = new IntersectionObserver(
      (entries) => {
        for (const e of entries)
          if (e.isIntersecting) {
            onScreen.add(e.target);
            if (e.target.matches(".px-loop")) begin(e.target);
          } else {
            onScreen.delete(e.target);
            if (alone && e.target.matches(".px-loop")) {
              begun.delete(e.target);
              stop(e.target);
              e.target.removeAttribute("data-on");
            }
          }
        wake();
      },
      { rootMargin: "80px" },
    );
    const find = (within: ParentNode) => {
      for (const icon of within.querySelectorAll(".px-loop"))
        sight.observe(icon);
    };
    find(document);
    take(document.getAnimations());

    // icons that arrive later (more students, a filter, another page), and one whose level changes under us
    const arrivals = new MutationObserver((records) => {
      for (const { type, target, addedNodes } of records)
        if (type === "attributes") {
          if (onScreen.has(target as Element)) begin(target as Element);
          else find(target.parentNode ?? document);
        } else
          for (const n of addedNodes)
            if (n instanceof Element) {
              if (n.matches(".px-loop")) sight.observe(n);
              else find(n);
            }
    });
    arrivals.observe(document.body, {
      childList: true,
      subtree: true,
      attributeFilter: ["data-anim"],
    });
    // and any other endless drawing, like the sleeping cat, as it starts
    const onStart = (e: AnimationEvent) => {
      if (e.target instanceof Element && !e.target.closest(".px-loop"))
        take(e.target.getAnimations());
    };
    document.addEventListener("animationstart", onStart);
    document.addEventListener("visibilitychange", wake);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(beginning);
      sight.disconnect();
      arrivals.disconnect();
      document.removeEventListener("animationstart", onStart);
      document.removeEventListener("visibilitychange", wake);
      calm.removeEventListener("change", onCalm);
      for (const icon of running.keys()) {
        stop(icon);
        icon.removeAttribute("data-on");
      }
      for (const a of document.getAnimations())
        if (taken.has(a) && a.playState === "paused") a.play();
    };
  }, []);
  return <InlineScript code={HOLD} />;
}
