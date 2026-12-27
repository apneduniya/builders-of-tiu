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
    <fieldset className="px-tabs px-view">
      <legend className="px-sr">how much to show</legend>
      {(["simple", "all"] as const).map((v) => (
        <label key={v}>
          <input
            type="radio"
            name="view"
            value={v}
            checked={view === v}
            // not onChange: for an instant after React starts, "Simple" is still marked while "All stats" is showing, and
            // pressing what is marked is no change. The arrow keys click too
            onClick={() => choose(v)}
            readOnly
            className="sr-only"
          />
          {LABEL[v]}
        </label>
      ))}
      <SlideThumb group="view" active={view} />
    </fieldset>
  );
}
