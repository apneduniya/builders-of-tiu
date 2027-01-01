"use client";

import { useEffect } from "react";
import { InlineScript } from "./inline-script";

type Early = {
  __early?: () => HTMLButtonElement | HTMLInputElement | null;
};

// Runs as the page is read, long before React on a slow phone. Links work by themselves; a button or switch does nothing
// yet. Pressing a label also presses its input, which comes second and is the one kept.
// React marks each element it takes over. From then on it answers presses there itself, and one it has answered isn't kept:
// pressed a second time, a menu would open and close again. But a press on a part it can't reach yet it stops on its way
// down, without a word, so a press only counts as answered once it comes back up. One on a button that only stands in until
// its part starts (twin, below) comes back up too, with nobody to answer it: that button never gets the mark.
const KEEP = `(function(d){var b=null;function k(e){b=e.target.closest&&e.target.closest("button,input[type=radio]")}function a(){if(b&&Object.keys(b).some(function(n){return n.indexOf("__reactProps$")===0}))b=null}d.addEventListener("click",k,true);d.addEventListener("click",a);window.__early=function(){d.removeEventListener("click",k,true);d.removeEventListener("click",a);return b}})(document)`;

/**
 * A part that reads the URL is drawn anew as it starts (a Suspense fallback gives way to it), so the button that was pressed
 * is gone and its twin stands there. Only one that says the same and is in the same state: a filter that turns out to be on
 * already would go off. None, when it isn't clear which.
 */
function twin(of: Element): HTMLButtonElement | undefined {
  if (!(of instanceof HTMLButtonElement)) return;
  const same = [...document.querySelectorAll("button")].filter(
    (b) =>
      b.textContent === of.textContent &&
      ["aria-label", "aria-pressed", "aria-expanded"].every(
        (a) => b.getAttribute(a) === of.getAttribute(a),
      ),
  );
  return same.length === 1 ? same[0] : undefined;
}

/** A button or switch pressed before React has started is pressed for the visitor once it has. Only their last press counts. */
export function EarlyClicks() {
  useEffect(() => {
    // after every other part of the page has started too
    const t = setTimeout(() => {
      const w = window as Early;
      const early = w.__early?.();
      delete w.__early;
      const pressed = early?.isConnected ? early : early && twin(early);
      if (!pressed) return;
      // a form's own button has worked already: once more would send it twice
      if (pressed.type === "submit" && pressed.form) return;
      // the browser has already moved the switch, and pressing one that is on says nothing
      if (pressed instanceof HTMLInputElement) pressed.checked = false;
      pressed.click();
    });
    return () => clearTimeout(t);
  }, []);
  return <InlineScript code={KEEP} />;
}
