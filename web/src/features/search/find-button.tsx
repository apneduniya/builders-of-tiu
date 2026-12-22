"use client";

import { PixelSprite } from "@/components/pixel/sprite";
import { usePage } from "@/lib/store";

/** A button that opens the header's "Find a student" palette (search-command.tsx). */
export function FindStudentButton() {
  return (
    <button
      type="button"
      className="px-btn"
      onClick={() => usePage.setState({ searchOpen: true })}
    >
      <PixelSprite name="search" size={18} animate />
      Find a student
      <kbd aria-hidden>/</kbd>
    </button>
  );
}
