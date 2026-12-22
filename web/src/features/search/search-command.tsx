"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { PixelSprite } from "@/components/pixel/sprite";
import { searchQuery } from "@/lib/query";
import { usePage } from "@/lib/store";

// The palette (cmdk + dialog) and the index load only when someone reaches for search; the button costs almost nothing.
const loadDialog = () => import("./search-dialog");
type Dialog = Awaited<ReturnType<typeof loadDialog>>["default"];

const setOpen = (searchOpen: boolean) => usePage.setState({ searchOpen });

export function SearchCommand() {
  const open = usePage((s) => s.searchOpen);
  const [Dialog, setDialog] = useState<Dialog | null>(null);
  const client = useQueryClient();
  const load = () => loadDialog().then((m) => setDialog(() => m.default));
  const warm = () => {
    void load().catch(() => undefined);
    void client.prefetchQuery(searchQuery);
  };

  // opened from here, a key, or a "Find a student" button elsewhere on the page
  useEffect(() => {
    if (!open || Dialog) return;
    loadDialog().then(
      (m) => setDialog(() => m.default),
      // the code didn't load (offline): close, so the next press tries again
      () => setOpen(false),
    );
  }, [open, Dialog]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing =
        e.target instanceof HTMLElement &&
        (e.target.isContentEditable ||
          /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName));
      if (
        (e.key === "k" && (e.metaKey || e.ctrlKey)) ||
        (e.key === "/" && !typing)
      ) {
        e.preventDefault();
        setOpen(!usePage.getState().searchOpen);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        onPointerEnter={warm}
        onFocus={warm}
        aria-haspopup="dialog"
        aria-label="Find a student"
        className="px-find"
      >
        <PixelSprite name="search" size={18} animate />
        <span className="t">Find a student</span>
        <kbd aria-hidden>/</kbd>
      </button>
      {Dialog && <Dialog open={open} setOpen={setOpen} />}
    </>
  );
}
