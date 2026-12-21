"use client";

import { ProfileTick, User } from "reicon-react";
import { setMe, useMe } from "@/hooks/use-me";

export function MeButton({ id }: { id: string }) {
  const me = useMe();
  const on = me === id;
  return (
    // the site's own button, so it matches Share beside it (same height, border and radius)
    <button
      type="button"
      className={on ? "px-btn dark" : "px-btn"}
      onClick={() => setMe(on ? null : id)}
      aria-pressed={on}
    >
      {on ? (
        <ProfileTick size={15} aria-hidden />
      ) : (
        <User size={15} aria-hidden />
      )}
      {on ? "This is you" : "This is me"}
    </button>
  );
}
