"use client";

import { PixelSprite } from "@/components/pixel/sprite";

/** A button that opens the header's "Find a student" palette (search-command.tsx listens for `tiu:search`). */
export function FindStudentButton() {
  return (
    <button
      type="button"
      className="px-btn"
      onClick={() => window.dispatchEvent(new Event("tiu:search"))}
    >
      <PixelSprite name="search" size={18} animate />
      Find a student
      <kbd aria-hidden>/</kbd>
    </button>
  );
}
