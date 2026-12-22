"use client";

import { useEffect, useState } from "react";
import { PixelSprite } from "@/components/pixel/sprite";

// The palette (cmdk + dialog) and the index load only when someone reaches for search; the button costs almost nothing.
const loadDialog = () => import("./search-dialog");
type Dialog = Awaited<ReturnType<typeof loadDialog>>["default"];

export function SearchCommand() {
  const [open, setOpen] = useState(false);
  const [Dialog, setDialog] = useState<Dialog | null>(null);
  const warm = () => {
    void loadDialog().then((m) => {
      setDialog(() => m.default);
      void m.loadIndex().catch(() => undefined);
    });
  };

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
        void loadDialog().then((m) => {
          setDialog(() => m.default);
          setOpen((o) => !o);
        });
      }
    };
    const onOpen = () =>
      void loadDialog().then((m) => {
        setDialog(() => m.default);
        setOpen(true);
      });
    window.addEventListener("keydown", onKey);
    window.addEventListener("tiu:search", onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("tiu:search", onOpen);
    };
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() =>
          void loadDialog().then((m) => {
            setDialog(() => m.default);
            setOpen(true);
          })
        }
        onPointerEnter={warm}
        onFocus={warm}
        aria-haspopup="dialog"
        aria-label="Find a student"
        className="px-find"
      >
        <PixelSprite name="search" size={18} animate />
        <span className="t">
          <span className="lg">Find a student</span>
          <span className="sm">Find</span>
        </span>
        <kbd aria-hidden>/</kbd>
      </button>
      {Dialog && <Dialog open={open} setOpen={setOpen} />}
    </>
  );
}
