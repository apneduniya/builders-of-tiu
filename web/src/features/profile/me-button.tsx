"use client";

import { PixelSprite } from "@/components/pixel/sprite";
import { setMe, useMe } from "@/hooks/use-me";

export function MeButton({ id }: { id: string }) {
  const me = useMe();
  const on = me === id;
  return (
    // blue is "you" on the board too: a wash while it is an offer, solid once picked
    <button
      type="button"
      className="px-btn me"
      onClick={() => setMe(on ? null : id)}
      aria-pressed={on}
    >
      <PixelSprite name={on ? "check" : "user"} size={18} animate />
      {on ? "This is you" : "This is me"}
    </button>
  );
}
