"use client";

import { useLayoutEffect, useSyncExternalStore } from "react";
import { SlideThumb } from "@/components/site/slide-thumb";
import { pickView, VIEW_KEY, type View } from "./view";

const LABEL: Record<View, string> = { simple: "Simple", all: "All stats" };
const listeners = new Set<() => void>();

const read = (): View =>
  document.documentElement.dataset.view === "all" ? "all" : "simple";

function show(view: View) {
  document.documentElement.dataset.view = view;
  for (const l of listeners) l();
}

function choose(view: View) {
  try {
    localStorage.setItem(VIEW_KEY, view);
  } catch {}
  // the address says which view this is, so Share and copy pass on what you are looking at
  const url = new URL(location.href);
  if (view === "all") url.searchParams.set("view", "all");
  else url.searchParams.delete("view");
  history.replaceState(history.state, "", url);
  show(view);
}

const useView = () =>
  useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    read,
    (): View => "simple",
  );

export function ViewSwitch() {
  const view = useView();
  // arriving from another page of the site: no inline script ran
  useLayoutEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(VIEW_KEY);
    } catch {}
    show(pickView(location.search, saved));
  }, []);
  return (
    <fieldset className="px-tabs px-view m-0 border-0">
      <legend className="px-sr">how much to show</legend>
      {(["simple", "all"] as const).map((v) => (
        <label key={v}>
          <input
            type="radio"
            name="view"
            value={v}
            checked={view === v}
            onChange={() => choose(v)}
            className="sr-only"
          />
          {LABEL[v]}
        </label>
      ))}
      <SlideThumb group="view" active={view} />
    </fieldset>
  );
}

/** A tile at the end of the simple view: turns on All stats and goes to the section with the heading `to`. */
export function ShowAll({
  to,
  children,
}: {
  to: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={() => {
        choose("all");
        const at = document.getElementById(to);
        if (!at) return;
        at.tabIndex = -1;
        at.focus({ preventScroll: true });
        at.scrollIntoView({
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "auto"
            : "smooth",
        });
      }}
    >
      {children}
    </button>
  );
}
