import type { Reading } from "@/components/detent/components/baseline/BaselineChart";

/**
 * The sentence over the rank chart: the rank first, then how far it moved, in places. `to` is the day being read
 * (today unless someone points at another) and `from` the day it is compared with. Ranks come in negated.
 */
export function rankHeadline(
  from: Reading,
  to: Reading,
  { back, now }: { back: boolean; now: boolean },
) {
  const gain = to.value - from.value;
  const n = Math.abs(gain);
  const places = `${n} ${n === 1 ? "place" : "places"}`;
  const lead = `#${-to.value} ${now ? "now" : `on ${to.label}`}, `;
  if (!gain) return { lead, word: "", rest: `the same as on ${from.label}.` };
  if (back)
    return {
      lead,
      word: `${places} ${gain > 0 ? "higher" : "lower"}`,
      rest: ` than on ${from.label}.`,
    };
  return {
    lead,
    word: `${gain > 0 ? "up" : "down"} ${places}`,
    rest: ` since ${from.label}.`,
  };
}
