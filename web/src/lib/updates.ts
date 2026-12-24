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

const inIndia = (o: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-IN", { ...o, timeZone: "Asia/Kolkata" });

/** "24 Dec, 12:24 pm" */
export const updatedLabel = (t: number) =>
  inIndia({
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(t);

/** "5:15 pm" */
export const clock = (t: number) =>
  inIndia({ hour: "numeric", minute: "2-digit" }).format(t);
