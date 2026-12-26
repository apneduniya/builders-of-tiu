export type Reading = { label: string; rank: number };

/** The drawing in a sentence, for those who can't see it: the rank on a day, then how far it is from the first one. */
export function rankHeadline(first: Reading, on: Reading, now: boolean) {
  const gain = first.rank - on.rank;
  const n = Math.abs(gain);
  const lead = `#${on.rank} ${now ? "now" : `on ${on.label}`}`;
  if (first === on) return `${lead}.`;
  if (!gain) return `${lead}, the same as on ${first.label}.`;
  return `${lead}, ${gain > 0 ? "up" : "down"} ${n} ${n === 1 ? "place" : "places"} since ${first.label}.`;
}
