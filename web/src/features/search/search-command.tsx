"use client";

import { useEffect, useState } from "react";
import { SearchNormal } from "reicon-react";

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
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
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
        className="group flex h-9 w-full items-center gap-2.5 rounded-lg border border-input bg-card px-3 text-sm text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground sm:w-64"
      >
        <SearchNormal size={16} aria-hidden />
        <span className="flex-1 text-left">Find yourself</span>
        <kbd className="hidden rounded border border-input px-1.5 font-mono text-[11px] sm:inline">
          /
        </kbd>
      </button>
      {Dialog && <Dialog open={open} setOpen={setOpen} />}
    </>
  );
}
