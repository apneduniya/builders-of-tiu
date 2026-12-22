// Which profile a visitor sees: the simple one, or that plus every stat. Both are in the page; the choice is an
// attribute on <html> (data-view) and pixel.css hides `.px-full` without it, so nothing waits for a script.
export type View = "simple" | "all";
export const VIEW_KEY = "standings:profile-view";

/** A link that asks for a view wins; otherwise the visitor's own last choice; otherwise simple. */
export function pickView(search: string, saved: string | null): View {
  const asked = new URLSearchParams(search).get("view");
  if (asked === "all" || asked === "simple") return asked;
  return saved === "all" ? "all" : "simple";
}

/** The same rule as pickView, run before the first paint so a remembered "all" never flashes the short page. */
export const VIEW_SCRIPT = `(function(){var s=null;try{s=localStorage.getItem("${VIEW_KEY}")}catch(e){}var q=new URLSearchParams(location.search).get("view");document.documentElement.dataset.view=q==="all"||q==="simple"?q:s==="all"?"all":"simple"})()`;
