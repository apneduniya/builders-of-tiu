// When the site gets new data. The scheduled sync starts at these times (scripts/daily.sh full, and its timer) and is live
// about 50 minutes later. Change them together.
const START = [6 * 60 + 10, 11 * 60 + 10, 16 * 60 + 10, 21 * 60 + 10]; // minutes after midnight in India

const MIN = 60_000;
const DAY = 24 * 60 * MIN;
const IST = 330 * MIN;
const TAKES = 50 * MIN;
/** How late a sync may be before we stop naming it and name the one after. */
const LATE = 30 * MIN;

/** When the first sync after this page's data should be live, never one that should have happened already. */
export function nextUpdate(data: number, now: number): number {
  const midnight =
    Math.floor((Math.max(data, now - DAY) + IST) / DAY) * DAY - IST;
  for (let d = 0; ; d++)
    for (const m of START) {
      const start = midnight + d * DAY + m * MIN;
      if (start > data && start + TAKES + LATE > now) return start + TAKES;
    }
}

// Written out by hand: "en-IN" comes out as "5:15 pm" on Linux and "5:15 PM" on a Mac.
const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");

/** "5:15 pm", in India */
export const clock = (t: number) => {
  const d = new Date(t + IST);
  const h = d.getUTCHours();
  return `${h % 12 || 12}:${String(d.getUTCMinutes()).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
};

/** "24 Dec, 12:24 pm" */
export const updatedLabel = (t: number) => {
  const d = new Date(t + IST);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}, ${clock(t)}`;
};
