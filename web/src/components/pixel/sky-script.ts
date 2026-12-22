// The hero's inline script for pinned moments. Only the server renders it: the table it needs takes a thousand samples of
// the day, which neither the page nor the worker should compute again.
import { lightTextRatio } from "./sky-model";
import { PINNED } from "./sky-phase";

/** the stretches of the loop where the hero text is white */
const DARK_SPANS: [number, number][] = (() => {
  const out: [number, number][] = [];
  let from = -1;
  for (let i = 0; i <= 1000; i++) {
    const u = i / 1000;
    const dark = lightTextRatio(u) > 1;
    if (dark && from < 0) from = u;
    if ((!dark || i === 1000) && from >= 0) {
      out.push([from, u]);
      from = -1;
    }
  }
  return out;
})();

/**
 * Runs before first paint inside the hero: for a pinned moment (`?sky=night` or `?sky=0.75`), sets data-dark when that
 * moment wants white text, from the same table the canvas uses, so the text never flashes the wrong colour.
 */
export const PHASE_SCRIPT = `(function(){try{var q=new URLSearchParams(location.search).get("sky");if(!q)return;var P=${JSON.stringify(PINNED)},S=${JSON.stringify(DARK_SPANS.map(([a, b]) => [Math.round(a * 1000) / 1000, Math.round(b * 1000) / 1000]))};var u=q in P?P[q]:((Number(q)%1)+1)%1;if(isNaN(u))return;for(var i=0;i<S.length;i++)if(u>=S[i][0]&&u<=S[i][1]){document.currentScript.parentElement.dataset.dark="1";return}}catch(e){}})()`;
