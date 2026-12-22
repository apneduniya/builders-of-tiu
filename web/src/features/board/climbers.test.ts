import { expect, test } from "bun:test";
import type { Row } from "@/lib/types";
import { climbers } from "./climbers";

const row = (id: string, rank: number, d7: number | null, d30: number | null) =>
  ({ id, rank, move: { d7, d30, d365: null, isNew: false } }) as Row;

test("biggest climb first; ties go to the better rank; people going down stay out", () => {
  const c = climbers([
    row("a", 1, 0, -2),
    row("b", 2, 0, 3),
    row("c", 3, 0, 9),
    row("d", 4, 0, 3),
  ]);
  expect(c?.when).toBe("this month");
  expect(c?.rows.map((r) => r.id)).toEqual(["c", "b", "d"]);
});

test("uses the week until there is a month of history", () => {
  const c = climbers([
    row("a", 1, 1, null),
    row("b", 2, 2, null),
    row("c", 3, 3, null),
  ]);
  expect(c?.when).toBe("this week");
});

test("no history, or fewer than three climbers: nothing", () => {
  expect(climbers([row("a", 1, null, null)])).toBeNull();
  expect(climbers([row("a", 1, 2, 2), row("b", 2, 2, 2)])).toBeNull();
});
