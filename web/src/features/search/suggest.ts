import type { SearchEntry } from "@/lib/types";

const PAGES = ["activity", "leetcode", "method", "claim", "me"];
const MAX = 3;
/** at most this share of the letters may be wrong */
const CUTOFF = 0.25;

const plain = (s: string) =>
  s
    .normalize("NFD")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

/**
 * Edits between two words; two swapped neighbours count as one, the commonest typing slip. Past `most` it stops and says
 * Infinity: nearly everyone on the list is that far off, and this runs for all of them while the page waits.
 */
export function edits(a: string, b: string, most = Number.POSITIVE_INFINITY) {
  if (Math.abs(a.length - b.length) > most) return Number.POSITIVE_INFINITY;
  // three rows are enough: this one, the last, and the one before for the swap
  let before: number[] = [];
  let last = Array.from({ length: b.length + 1 }, (_, j) => j);
  let row: number[] = [];
  for (let i = 1; i <= a.length; i++) {
    row[0] = i;
    let least = i;
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1] ? 0 : 1;
      let n = Math.min(last[j]! + 1, row[j - 1]! + 1, last[j - 1]! + same);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        n = Math.min(n, before[j - 2]! + 1);
      row[j] = n;
      if (n < least) least = n;
    }
    // a swap reaches one row further back, so one more than `most` can still come good
    if (least > most + 1) return Number.POSITIVE_INFINITY;
    [before, last, row] = [last, row, before];
  }
  return last[b.length]!;
}

/** The name or handle in a missing page's address (/u/anurag-roi, or just /anurag-roi), or null when it isn't one. */
export function wantedFrom(path: string): string | null {
  const parts = path.split("/").filter(Boolean);
  const raw =
    parts[0] === "u" ? parts[1] : parts.length === 1 ? parts[0] : undefined;
  if (!raw) return null;
  let s = raw;
  try {
    s = decodeURIComponent(raw);
  } catch {}
  const w = plain(s);
  if (w.length < 3 || w.length > 60) return null;
  // a mistyped page name isn't a person
  if (parts[0] !== "u" && PAGES.some((p) => edits(w, p) <= 2)) return null;
  return w;
}

/** The people that address most likely meant, best first; none when nothing is close. */
export function suggest(wanted: string, index: SearchEntry[]): SearchEntry[] {
  const scored: { p: SearchEntry; score: number }[] = [];
  for (const p of index) {
    const words = p.name.split(/\s+/);
    let score = 1;
    for (const k of [
      p.id,
      p.name,
      `${words[0]} ${words[words.length - 1]}`, // a middle name left out
      p.github,
      p.leetcode,
    ]) {
      const v = plain(k ?? "");
      if (v.length < 3) continue;
      if (v === wanted) score = 0;
      // the start of a name or handle: "anurag", or a handle without its number
      else if (wanted.length >= 4 && v.startsWith(wanted))
        score = Math.min(score, 0.2);
      else
        score = Math.min(
          score,
          edits(wanted, v, wanted.length * CUTOFF) / wanted.length,
        );
    }
    if (score <= CUTOFF) scored.push({ p, score });
  }
  scored.sort((a, b) => a.score - b.score); // ties keep the index's order, by rank
  // an exact handle or name is the answer; near misses beside it are noise
  const exact = scored.filter((s) => s.score === 0);
  return (exact.length ? exact : scored).slice(0, MAX).map((s) => s.p);
}
