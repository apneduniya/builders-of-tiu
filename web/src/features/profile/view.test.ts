import { expect, test } from "bun:test";
import { pickView, VIEW_KEY, VIEW_SCRIPT } from "./view";

const cases: [string, string | null, string][] = [
  ["", null, "simple"],
  ["", "all", "all"],
  ["", "nonsense", "simple"],
  ["?view=all", null, "all"],
  ["?view=simple", "all", "simple"],
  ["?view=nonsense", "all", "all"],
];

test("a link's view wins, then the visitor's last choice, then simple", () => {
  for (const [search, saved, want] of cases)
    expect(pickView(search, saved)).toBe(want as "simple" | "all");
});

test("the script before first paint follows the same rule", () => {
  for (const [search, saved, want] of cases) {
    const dataset: Record<string, string> = {};
    new Function("localStorage", "location", "document", VIEW_SCRIPT)(
      { getItem: (k: string) => (k === VIEW_KEY ? saved : null) },
      { search },
      { documentElement: { dataset } },
    );
    expect(dataset.view).toBe(want);
  }
});
