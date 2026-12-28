import type { SearchEntry } from "@/lib/types";

export const terms = (q: string) =>
  q.toLowerCase().trim().split(/\s+/).filter(Boolean);

/**
 * Who a search finds: everyone with each word somewhere in their name or handles. First the people with a name or handle
 * that starts with the first word, then the rest, each in the index's order (by rank).
 */
export function match(index: SearchEntry[], words: string[]): SearchEntry[] {
  if (!words.length) return index;
  const starts: SearchEntry[] = [];
  const rest: SearchEntry[] = [];
  for (const p of index) {
    const keys = [p.name, p.github ?? "", p.leetcode ?? ""].map((k) =>
      k.trim().toLowerCase(),
    );
    const all = keys.join(" ");
    if (!words.every((w) => all.includes(w))) continue;
    (keys.some((k) => k.startsWith(words[0])) ? starts : rest).push(p);
  }
  return [...starts, ...rest];
}
