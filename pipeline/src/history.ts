// Rank history: one small file per day (data/history/YYYY-MM-DD.json) holding only {id: [ghRank, lcRank]}.
// No names, no scores. Suppressed ids are scrubbed from every file on each run, and an id that changed is changed in every file.
import { readdirSync, mkdirSync } from "node:fs";
import { join } from "node:path";

export type DayRanks = Record<string, [number | null, number | null]>;
export type History = { date: string; ranks: DayRanks }[]; // oldest first

const DAY = 86_400_000;

export function historyDir(root: string) {
  const dir = join(root, "history");
  mkdirSync(dir, { recursive: true });
  return dir;
}

export async function readHistory(dir: string): Promise<History> {
  const files = readdirSync(dir).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
  const out: History = [];
  for (const f of files) out.push({ date: f.slice(0, 10), ranks: (await Bun.file(join(dir, f)).json()) as DayRanks });
  return out;
}

export async function writeDay(dir: string, date: string, ranks: DayRanks) {
  await Bun.write(join(dir, `${date}.json`), JSON.stringify(ranks));
}

/** Old id -> new id, for everyone whose GitHub account had another username in the last snapshot. */
export function renamedIds(last: { id: string; ghId: string | null }[], now: Map<string, string>): Map<string, string> {
  return new Map(last.flatMap((p) => {
    const id = p.ghId ? now.get(p.ghId) : undefined;
    return id && id !== p.id ? [[p.id, id] as const] : [];
  }));
}

/** Someone's past ranks go along to their new username. Whatever is there under that name was someone else's, or their own twice. */
export async function rename(dir: string, history: History, ids: Map<string, string>) {
  for (const day of history) {
    const moved = Object.entries(day.ranks).filter(([id]) => ids.has(id));
    if (!moved.length) continue;
    for (const [id] of moved) delete day.ranks[id];
    for (const [id, r] of moved) day.ranks[ids.get(id)!] = r;
    await writeDay(dir, day.date, day.ranks);
  }
}

export async function scrub(dir: string, history: History, ids: Set<string>) {
  for (const day of history) {
    const hit = Object.keys(day.ranks).filter((id) => ids.has(id));
    if (!hit.length) continue;
    for (const id of hit) delete day.ranks[id];
    await writeDay(dir, day.date, day.ranks);
  }
}

/** Past ranks on today's scale. A past day and today are compared among the same people, those ranked on both, so someone
 *  joining or leaving the board moves nobody; the places gained or lost there are then counted from today's real rank. */
export function amongRanked(history: History, ranks: DayRanks): History {
  const place = (of: DayRanks, ids: string[], board: 0 | 1) => new Map([...ids].sort((a, b) => of[a]![board]! - of[b]![board]!).map((id, i) => [id, i]));
  const onTodaysScale = (day: DayRanks, board: 0 | 1) => {
    const both = Object.keys(day).filter((id) => day[id]![board] != null && ranks[id]?.[board] != null);
    const [then, now] = [place(day, both, board), place(ranks, both, board)];
    return new Map(both.map((id) => [id, ranks[id]![board]! + then.get(id)! - now.get(id)!]));
  };
  return history.map(({ date, ranks: day }) => {
    const [gh, lc] = [onTodaysScale(day, 0), onTodaysScale(day, 1)];
    return { date, ranks: Object.fromEntries(Object.keys(day).map((id) => [id, [gh.get(id) ?? null, lc.get(id) ?? null]])) };
  });
}

/** The newest snapshot at least `days` days before `today`, if any. */
function dayBefore(history: History, today: string, days: number) {
  const cutoff = Date.parse(today) - days * DAY;
  for (let i = history.length - 1; i >= 0; i--) if (Date.parse(history[i]!.date) <= cutoff) return history[i]!;
  return null;
}

/** Positive = moved up (rank number went down). null when there is no comparison point. */
export function movement(history: History, today: string, id: string, board: 0 | 1, now: number | null) {
  const at = (days: number) => {
    const d = dayBefore(history, today, days);
    const was = d?.ranks[id]?.[board] ?? null;
    return d && was != null && now != null ? was - now : null;
  };
  const seenBefore = history.some((d) => d.date < today && d.ranks[id]?.[board] != null);
  const hadEarlierDay = history.some((d) => d.date < today); // a re-run on the same day is not "earlier"
  return { d7: at(7), d30: at(30), d365: at(365), isNew: hadEarlierDay && !seenBefore && now != null };
}

/** Points for the rank chart: every day of the last 30, one a week before that (52 weeks), plus today. */
export function rankSeries(history: History, today: string, id: string, board: 0 | 1, now: number | null): [string, number][] {
  const pts: [string, number][] = [];
  let lastWeek = -1;
  for (const d of history) {
    const age = Date.parse(today) - Date.parse(d.date);
    if (d.date >= today || age > 365 * DAY) continue;
    const r = d.ranks[id]?.[board];
    if (r == null) continue;
    if (age <= 30 * DAY) {
      pts.push([d.date, r]);
      continue;
    }
    const wk = Math.floor(Date.parse(d.date) / (7 * DAY)); // keep the last point of each week
    if (wk === lastWeek) pts[pts.length - 1] = [d.date, r];
    else pts.push([d.date, r]);
    lastWeek = wk;
  }
  if (now != null) pts.push([today, now]);
  return pts;
}
