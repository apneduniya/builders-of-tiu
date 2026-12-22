const STEP = 0.25; // BQ per column: 40 columns from 0 to 10
const COLS = 10 / STEP;
const col = (bq: number) => Math.min(COLS - 1, Math.floor(bq / STEP + 1e-9));

/** Everyone on the board by BQ, a column per quarter BQ. This person's place is marked in ink and the place the
 * next step earns in green; with no move to make, their own place is the green one. */
export function FieldChart({
  all,
  bq,
  to,
}: {
  all: number[];
  bq: number;
  to?: number;
}) {
  const n = Array<number>(COLS).fill(0);
  for (const x of all) n[col(x)]++;
  const max = Math.max(...n);
  const me = col(bq);
  const end = col(to ?? bq);
  return (
    <div
      className="px-field"
      role="img"
      aria-label={`${all.length} students by BQ, from 0 to 10. This profile is at ${bq.toFixed(1)}${to === undefined ? "" : ` and would be at ${to.toFixed(1)}`}.`}
    >
      {n.map((v, i) => (
        <i
          // biome-ignore lint/suspicious/noArrayIndexKey: fixed 40 columns
          key={i}
          className={i === end ? "end" : i === me ? "me" : undefined}
          style={{ height: v ? Math.max(3, Math.round((v / max) * 48)) : 1 }}
        >
          {(i === end || i === me) && <span />}
        </i>
      ))}
    </div>
  );
}
