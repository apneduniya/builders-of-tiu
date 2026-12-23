// The LeetCode board's "problems" card (pure, tested): one square per so many problems, piled up by difficulty.

/** 43 squares of 6px with 1px between them are exactly the rail's 300px. */
export const PER_LINE = 43;
/** For the card at tablet widths, where 43 to a line would stretch into a tower. */
export const PER_LINE_WIDE = 86;
const CELL = 6;
const STEP = 7;
const MAX_LINES = 20;
const UNITS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];

/** Problems per square: the smallest round number that keeps the pile within its height. */
export function unitFor(total: number): number {
  return (
    UNITS.find((u) => total / u <= PER_LINE * MAX_LINES) ??
    Math.ceil(total / (PER_LINE * MAX_LINES))
  );
}

/** One path per difficulty, in the order given, filled from the floor up. Anything solved gets at least a square. */
export function pile(split: number[], perLine = PER_LINE) {
  const unit = unitFor(split.reduce((s, n) => s + n, 0));
  const squares = split.map((n) =>
    n > 0 ? Math.max(1, Math.round(n / unit)) : 0,
  );
  const lines = Math.ceil(squares.reduce((s, n) => s + n, 0) / perLine);
  const height = Math.max(0, lines * STEP - (STEP - CELL));
  let at = 0;
  const paths = squares.map((n) => {
    let d = "";
    for (const end = at + n; at < end; at++) {
      const x = (at % perLine) * STEP;
      const y = height - CELL - Math.floor(at / perLine) * STEP;
      d += `M${x} ${y}h${CELL}v${CELL}h-${CELL}z`;
    }
    return d;
  });
  return {
    unit,
    squares,
    width: perLine * STEP - (STEP - CELL),
    height,
    paths,
  };
}
