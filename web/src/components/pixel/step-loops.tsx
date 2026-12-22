"use client";

// Runs the page's endless pixel loops (flame, crown and egg emblems, the globe, the sleeping cat) at the cost of their
// pictures, not of the screen's refresh. They are CSS animations of `visibility` in steps, which a browser can only run
// by working out styles on every refresh, for every icon, even far below the fold: more work than the hero's river.
//
// This takes each one over: paused, then moved along only when its next picture is due, and only while on screen. The
// CSS stays the one source of what loops and when, so new loops need nothing here, and without this script they simply
// run as CSS.
import { useEffect } from "react";

type Loop = {
  animation: Animation;
  /** page time at which the animation's own time was 0 */
  zero: number;
  delay: number;
  length: number;
  /** when in the cycle each picture starts, and what it looks like */
  steps: { at: number; look: string }[];
  shown: string | null;
};

/** an endless animation that only ever jumps between pictures, or null for any other kind */
function stepped(animation: Animation): Loop | null {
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
      steps.push({ at: computedOffset * duration, look: seen });
  }
  if (steps[0]?.at !== 0) return null;
  const time = Number(animation.currentTime ?? 0);
  return {
    animation,
    zero: performance.now() - time,
    delay,
    length: duration,
    steps,
    shown: null,
  };
}

/** the picture due at `now`, and how long until the next one */
function due(loop: Loop, now: number) {
  const time = now - loop.zero - loop.delay;
  if (time < 0) return { look: "", wait: -time };
  const at = time % loop.length;
  let i = loop.steps.length - 1;
  while (loop.steps[i].at > at) i--;
  const end = loop.steps[i + 1]?.at ?? loop.length;
  return { look: loop.steps[i].look, wait: end - at };
}

export function StepLoops() {
  useEffect(() => {
    if (!document.getAnimations || typeof KeyframeEffect === "undefined")
      return;
    const homes = new Map<Element, Set<Loop>>();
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
          const { look, wait } = due(loop, now + 8);
          if (look !== loop.shown) {
            loop.shown = look;
            loop.animation.currentTime = now + 8 - loop.zero;
          }
          next = Math.min(next, wait);
        }
      if (next < Infinity) timer = window.setTimeout(tick, Math.max(8, next));
    };
    const wake = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(tick, 0);
    };

    const sight = new IntersectionObserver(
      (entries) => {
        for (const e of entries)
          if (e.isIntersecting) onScreen.add(e.target);
          else onScreen.delete(e.target);
        wake();
      },
      { rootMargin: "80px" },
    );
    const take = (animation: Animation) => {
      if (taken.has(animation)) return;
      const loop = stepped(animation);
      const target = (animation.effect as KeyframeEffect | null)?.target;
      const home = target?.closest("svg") ?? target;
      if (!loop || !home) return;
      taken.add(animation);
      animation.pause();
      const loops = homes.get(home);
      if (loops) loops.add(loop);
      else {
        homes.set(home, new Set([loop]));
        sight.observe(home);
      }
      if (onScreen.has(home)) wake();
    };

    // rows that arrive later (more students, a filter) announce their loops as they start
    const onStart = (e: AnimationEvent) => {
      if (e.target instanceof Element)
        for (const a of e.target.getAnimations()) take(a);
    };
    for (const a of document.getAnimations()) take(a);
    document.addEventListener("animationstart", onStart);
    document.addEventListener("visibilitychange", wake);
    return () => {
      window.clearTimeout(timer);
      sight.disconnect();
      document.removeEventListener("animationstart", onStart);
      document.removeEventListener("visibilitychange", wake);
      for (const loops of homes.values())
        for (const { animation } of loops)
          if (animation.playState === "paused") animation.play();
    };
  }, []);
  return null;
}
