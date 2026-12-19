"use client";

import { PixelSprite } from "@/components/pixel/sprite";

/** The hero's search box. It opens the same palette as the header's find button and the / shortcut. */
export function SearchBox() {
  const open = () => window.dispatchEvent(new Event("tiu:search"));
  return (
    <button
      type="button"
      className="px-search"
      onClick={open}
      onPointerEnter={() => void import("./search-dialog")}
      aria-haspopup="dialog"
    >
      <PixelSprite name="search" size={24} />
      <span className="ph">Find yourself or a friend</span>
      <kbd aria-hidden>/</kbd>
    </button>
  );
}
