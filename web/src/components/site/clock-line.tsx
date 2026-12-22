"use client";

import { useEffect, useState } from "react";

/** A footer line that knows the visitor's hour (after dusk.bot's footer). Quiet in the daytime. */
function lineFor(h: number): string | null {
  if (h < 5) return "It’s late. The board will keep; go to sleep.";
  if (h < 8) return "Up early. A good hour to ship something small.";
  if (h >= 17 && h < 20) return "Evening where you are. One more commit?";
  if (h >= 22) return "Getting late. Push it and call it a night.";
  return null;
}

/** Renders nothing on the server (the page is static), then the line for the visitor's local hour. */
export function ClockLine() {
  const [line, setLine] = useState<string | null>(null);
  useEffect(() => {
    const tick = () => setLine(lineFor(new Date().getHours()));
    tick();
    const id = window.setInterval(tick, 5 * 60_000);
    return () => window.clearInterval(id);
  }, []);
  if (!line) return null;
  return <> {line}</>;
}
