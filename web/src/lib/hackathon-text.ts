// What a hackathon's facts are called on the site: its row, its own page, its share image and its calendar file agree.
import type { Hackathon } from "@pipeline/hackathons";

const date = (iso: string, o: Intl.DateTimeFormatOptions) =>
  new Date(iso).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", ...o });
export const day = (iso: string) => date(iso, { day: "numeric" });
export const shortMonth = (iso: string) => date(iso, { month: "short" });
export const dayMonth = (iso: string) =>
  date(iso, { day: "numeric", month: "short" });
export const month = (iso: string) =>
  date(iso, { month: "long", year: "numeric" });
export const year = (iso: string) => date(iso, { year: "numeric" });
const longDay = (iso: string) => date(iso, { day: "numeric", month: "long" });

/** It has ended, or nobody said when it is and applications have closed. */
export const over = (e: Hackathon, now: number) =>
  !(Date.parse(e.ends ?? e.applyBy ?? "") > now);
export const closed = (e: Hackathon, now: number) =>
  !!e.applyBy && Date.parse(e.applyBy) < now;

export const pageOf = (e: Hackathon) =>
  e.url ?? `https://${e.slug}.devfolio.co/`;
export const place = (e: Hackathon) =>
  e.venue ? `${e.venue}, ${e.city}` : e.city;

/** "6 to 7 Mar", or null when the organiser hasn't said */
export function days(e: Hackathon): string | null {
  if (!e.starts || !e.ends) return null;
  if (dayMonth(e.starts) === dayMonth(e.ends)) return dayMonth(e.starts);
  const from =
    month(e.starts) === month(e.ends) ? day(e.starts) : dayMonth(e.starts);
  return `${from} to ${dayMonth(e.ends)}`;
}

export function team(e: Hackathon): string | null {
  if (!e.team) return null;
  const [min, max] = e.team;
  if (min === max) return max === 1 ? "Solo" : `Teams of ${max}`;
  return min === 1 ? `Solo or up to ${max}` : `Teams of ${min} to ${max}`;
}

/** The hackathon in two or three sentences, for its page and for search results. */
export function inWords(e: Hackathon, now: number): string {
  const at = e.venue ? `at ${place(e)}` : `in ${e.city}`;
  const done = over(e, now);
  const when = !e.starts
    ? null
    : dayMonth(e.starts) === dayMonth(e.ends ?? e.starts)
      ? `on ${longDay(e.starts)} ${year(e.starts)}`
      : `from ${month(e.starts) === month(e.ends!) ? day(e.starts) : longDay(e.starts)} to ${longDay(e.ends!)} ${year(e.ends!)}`;
  const first = `${e.name} ${done && when ? "was" : "is"} an in-person hackathon ${at}${when ? `, ${when}` : ""}.`;
  if (done) return `${first} It is over.`;
  const apply =
    e.applyBy &&
    (closed(e, now)
      ? `Applications closed on ${longDay(e.applyBy)}.`
      : `Applications close on ${longDay(e.applyBy)}.`);
  return [
    first,
    !when && "The organisers haven’t listed its dates yet.",
    e.firstOnline && "Teams are picked online first.",
    apply,
  ]
    .filter(Boolean)
    .join(" ");
}
