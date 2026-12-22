"use client";

// The board's hero scene: the Hooghly at Kolkata, full width behind the header and the hero, drawn the way boat.dev draws
// its lake. Every cell of the scene (one cell = --sky-px CSS px) gets a brightness level on the hour's colour ramp, 21
// shades from its darkest to the page's white, and is filled with a fine 1px ordered dither between the two nearest.
// So gradients, glows and mist come out soft and printed, while shapes keep the cell grid. The ghat's stone has a ramp of
// its own; only the lights after dark and the podium's brick (podium-art.ts) are off the ramps.
//
// A day turns in a loop (sky-phase.ts): the sun rises in the bridge's middle span, arcs up and sets through its truss,
// then the moon. Where things are is laid out once per size (river-scene.ts); each frame computes the levels from the
// light and paints the cells that changed (river-render.ts).
//
// It never runs on the page's own thread and doesn't wait for React: an inline script at the end of the hero measures it
// and hands a canvas to a worker (river-boot.ts, river-engine.ts). This component picks that scene up, starts one itself
// when the hero arrives by a link instead of a page load, and holds the Pause button. The scene rests off screen, in a
// hidden tab, while a finger scrolls and when paused; reduced motion gets one still daytime frame. The hero gets
// data-drawn once the scene shows and data-dark while its sky wants light text.
import { useEffect, useRef, useState } from "react";
import { bootRiver, type River, type RiverHost } from "./river-boot";

export function RiverSky({ src }: { src: string }) {
  const box = useRef<HTMLDivElement>(null);
  const river = useRef<River | null>(null);
  // a scene that moves beside text needs a way to stop it (WCAG 2.2.2); the choice is remembered on this device
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const host = box.current?.parentElement as RiverHost | null | undefined;
    if (!host) return;
    const scene = host.__river ?? bootRiver(host, src);
    host.__river = scene;
    river.current = scene;
    setPaused(scene.paused);
    return () => {
      scene.stop();
      host.__river = undefined;
      river.current = null;
    };
  }, [src]);

  return (
    <>
      {/* the canvas is added here by river-boot.ts, often before React: its children are never React's */}
      <div
        ref={box}
        className="px-sky-box"
        aria-hidden
        suppressHydrationWarning
        // biome-ignore lint/security/noDangerouslySetInnerHtml: an empty string, so React leaves the contents alone
        dangerouslySetInnerHTML={{ __html: "" }}
      />
      <button
        type="button"
        className="px-sky-pause"
        aria-pressed={paused}
        aria-label="Pause the river"
        onClick={() => {
          river.current?.setPaused(!paused);
          setPaused(!paused);
        }}
      >
        {paused ? "Play" : "Pause"}
      </button>
    </>
  );
}
