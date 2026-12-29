"use client";

import { useMe } from "@/hooks/use-me";

// Profile ids are slugs ([a-z0-9-]), so they need no escaping in the selector (this also renders on the server).
/** In "Around …", the profile's own row gets an ink bar. Blue is added only when the viewer is that person. */
export function AroundMark({ id }: { id: string }) {
  const me = useMe();
  const li = `.px-lb.compact li[data-id="${id}"]`;
  const sel = `${li} .px-row`;
  // the focus ring is a shadow too, and a row has one at a time (pixel.css: it shows when the name in it has focus)
  const bar = `${li}:not(:has(.px-nm:focus-visible)) .px-row`;
  return (
    <style>
      {me === id
        ? `${sel}{background:var(--px-blue-wash)}${bar}{box-shadow:inset 3px 0 0 var(--px-blue)}`
        : `${bar}{box-shadow:inset 3px 0 0 var(--px-ink)}`}
    </style>
  );
}
