"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { PixelSprite } from "@/components/pixel/sprite";
import { searchQuery } from "@/lib/query";
import { idle } from "@/lib/quiet";
import { usePage } from "@/lib/store";

// The palette (cmdk + dialog) and the index load only when someone reaches for search; the button costs almost nothing.
const loadDialog = () => import("./search-dialog");
type Dialog = Awaited<ReturnType<typeof loadDialog>>["default"];

const setOpen = (searchOpen: boolean) => usePage.setState({ searchOpen });

/**
 * A phone has no pointer to rest on the button first, so its code would only start downloading at the tap: on Android
 * phones the palette took 3 to 5 s to appear, and people tapped again (PostHog dead clicks, Dec 2026). So a phone
 * fetches the code once the page is idle. Not with data saver on; the list of people still waits for the tap.
 */
function useCodeEarlyOnPhones() {
  useEffect(() => {
    const conn = (
      navigator as Navigator & { connection?: { saveData?: boolean } }
    ).connection;
    if (conn?.saveData || !matchMedia("(hover: none)").matches) return;
    let gone = false;
    const fetchCode = () =>
      idle(4000).then(() => {
        if (!gone) void loadDialog().catch(() => undefined);
      });
    if (document.readyState === "complete") void fetchCode();
    else window.addEventListener("load", fetchCode, { once: true });
    return () => {
      gone = true;
      window.removeEventListener("load", fetchCode);
    };
  }, []);
}

export function SearchCommand() {
  const open = usePage((s) => s.searchOpen);
  const [Dialog, setDialog] = useState<Dialog | null>(null);
  const client = useQueryClient();
  const load = () => loadDialog().then((m) => setDialog(() => m.default));
  const warm = () => {
    void load().catch(() => undefined);
    void client.prefetchQuery(searchQuery);
  };
  useCodeEarlyOnPhones();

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
        // pressed before the palette's code arrived: the press shows at once instead of looking like nothing happened
        aria-busy={(open && !Dialog) || undefined}
        aria-label="Find a student"
        aria-keyshortcuts="/"
        title="Find a student ( / )"
        className="px-find"
      >
        <PixelSprite name="search" size={18} animate />
      </button>
      {Dialog && <Dialog open={open} setOpen={setOpen} />}
    </>
  );
}
