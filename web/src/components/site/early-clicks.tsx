"use client";

import { useEffect } from "react";
import { InlineScript } from "./inline-script";

type Early = {
  __early?: () => HTMLButtonElement | HTMLInputElement | null;
};

// Runs as the page is read, long before React on a slow phone. Links work by themselves; a button or switch does nothing
// yet. Pressing a label also presses its input, which comes second and is the one kept.
// React marks the document the moment it takes the page over. From then on it answers presses itself, also on parts it
// hasn't reached yet, so those aren't kept: pressed a second time, a menu would open and close again.
const KEEP = `(function(d){var b=null;function k(e){b=Object.keys(d).some(function(n){return n.indexOf("__reactContainer$")===0})?null:e.target.closest&&e.target.closest("button,input[type=radio]")}d.addEventListener("click",k,true);window.__early=function(){d.removeEventListener("click",k,true);return b}})(document)`;

/** A button or switch pressed before React has started is pressed for the visitor once it has. Only their last press counts. */
export function EarlyClicks() {
  useEffect(() => {
    // after every other part of the page has started too
    const t = setTimeout(() => {
      const w = window as Early;
      const pressed = w.__early?.();
      delete w.__early;
      if (!pressed?.isConnected) return;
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
