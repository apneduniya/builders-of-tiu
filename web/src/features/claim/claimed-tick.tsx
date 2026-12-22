import { CLAIMS } from "@/lib/claims";

const WHY = "Claimed: the owner signed in with GitHub";
// eight lobes around a disc, drawn here rather than traced from anyone's badge
const LOBES = Array.from({ length: 8 }, (_, i) => {
  const a = (i * Math.PI) / 4 + Math.PI / 8;
  return [12 + 7.4 * Math.cos(a), 12 + 7.4 * Math.sin(a)].map((n) =>
    n.toFixed(2),
  );
});

/** The blue tick after a claimed person's name (Adarsh, 23 Dec 2026): the owner signed in and stands behind this
 *  profile. It says nothing about score or rank. */
export function ClaimedTick({ size = 16 }: { size?: number }) {
  if (!CLAIMS) return null;
  return (
    <span role="img" aria-label={WHY} title={WHY} className="px-tick">
      <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
        <circle cx="12" cy="12" r="8.6" />
        {LOBES.map(([x, y]) => (
          <circle key={`${x},${y}`} cx={x} cy={y} r="3.5" />
        ))}
        <path d="m7.9 12.3 2.8 2.8 5.4-5.9" />
      </svg>
    </span>
  );
}
