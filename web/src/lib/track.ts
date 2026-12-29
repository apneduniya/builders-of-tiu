// What people did, for the moments a click alone doesn't tell (ADR 0013): did it work, and how did a game end.
// PostHog starts late and on the published site only (components/site/analytics.tsx); what happens before waits for it, also
// across the next page, because joining and publishing leave the page at once.

/** Never what someone typed: fixed words, counts and yes or no. */
export type Facts = Record<string, string | number | boolean | string[]>;
type Moment = { name: string; facts: Facts; at: number };
type Send = (name: string, facts: Facts, at: Date) => void;

const KEY = "tiu:moments";
const MOST = 20;
let send: Send | null = null;

const waiting = (): Moment[] => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? "[]");
  } catch {
    return [];
  }
};

/** Never throws: a save that worked mustn't look like one that didn't. */
export function track(name: string, facts: Facts = {}) {
  try {
    if (send) return send(name, facts, new Date());
    sessionStorage.setItem(
      KEY,
      JSON.stringify(
        [...waiting(), { name, facts, at: Date.now() }].slice(-MOST),
      ),
    );
  } catch {}
}

/** PostHog is there: what waited goes first, with the time it happened. */
export function trackWith(to: Send) {
  send = to;
  const before = waiting();
  try {
    sessionStorage.removeItem(KEY);
    for (const m of before) to(m.name, m.facts, new Date(m.at));
  } catch {}
}
