"use client";

import { SearchNormal } from "reicon-react";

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
      <SearchNormal size={18} aria-hidden />
      <span className="ph">find yourself or a friend</span>
      <kbd aria-hidden>/</kbd>
      <span className="go" aria-hidden>
        find
      </span>
    </button>
  );
}
