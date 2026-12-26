import { nf } from "./format";

/** The number a piece of text is, and how many decimals it shows; null when it isn't one ("–", "Resting"). */
export function figure(text: string) {
  const m = /^\s*([\d,]+)(?:\.(\d+))?\s*$/.exec(text);
  if (!m) return null;
  return {
    value: Number(text.replaceAll(",", "")),
    decimals: m[2]?.length ?? 0,
  };
}
export const written = (n: number, decimals: number) =>
  decimals ? n.toFixed(decimals) : nf.format(Math.round(n));

/** Runs from one number to another, fast first and then settling. Returns what stops it. */
export function count(
  from: number,
  to: number,
  ms: number,
  show: (n: number) => void,
) {
  const t0 = performance.now();
  let id = requestAnimationFrame(function tick(t) {
    const p = Math.min(1, Math.max(0, (t - t0) / ms));
    // before the last call, so whoever is shown the end may already start another
    if (p < 1) id = requestAnimationFrame(tick);
    show(p < 1 ? from + (to - from) * (1 - (1 - p) ** 4) : to);
  });
  return () => cancelAnimationFrame(id);
}
