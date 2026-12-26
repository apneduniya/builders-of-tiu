"use client";

import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

/**
 * A header button that opens a panel of links. Opening moves focus to the first one; Escape, a press elsewhere, tabbing
 * out or changing page closes it.
 */
export function useDisclosure<P extends HTMLElement>() {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<P>(null);
  const path = usePathname();

  // only when the path changes: closing as the page starts would undo a press from the moment before
  const at = useRef(path);
  useEffect(() => {
    if (at.current === path) return;
    at.current = path;
    setOpen(false);
  }, [path]);

  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector<HTMLElement>("a")?.focus();
    const inside = (t: EventTarget | null) =>
      t instanceof Node &&
      (panel.current?.contains(t) || button.current?.contains(t));
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    const onDown = (e: PointerEvent) => {
      if (!inside(e.target)) setOpen(false);
    };
    const onFocus = (e: FocusEvent) => {
      if (!inside(e.target)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("focusin", onFocus);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("focusin", onFocus);
    };
  }, [open]);

  return { open, setOpen, button, panel, panelId };
}
