// When the site is published. The sync starts at 06:10, 11:10, 16:10 and 21:10 IST (scripts/daily.sh and its timer) and
// is live about an hour later. Change these together.
const LIVE_AT = [7 * 60 + 15, 12 * 60 + 15, 17 * 60 + 15, 22 * 60 + 15]; // minutes after midnight in India

const MIN = 60_000;
const DAY = 24 * 60 * MIN;
const IST = 330 * MIN;
/** A page this young came from the sync that is due now, so that one isn't "next". */
const SAME_SYNC = 45 * MIN;
/** How late a sync may be before we stop naming it and name the one after. */
const LATE = 30 * MIN;

/** The next publish after the data on this page, never one that should have happened already. */
export function nextUpdate(generated: number, now: number): number {
  const midnight =
    Math.floor((Math.max(generated, now - DAY) + IST) / DAY) * DAY - IST;
  for (let d = 0; ; d++)
    for (const m of LIVE_AT) {
      const at = midnight + d * DAY + m * MIN;
      if (at > generated + SAME_SYNC && at + LATE > now) return at;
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
