import { expect, test } from "bun:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type DayRanks, movement, rankSeries, readHistory, rename, renamedIds, writeDay } from "../src/history";

const stored = async (days: Record<string, DayRanks>) => {
  const dir = mkdtempSync(join(tmpdir(), "tiu-history-"));
  for (const [date, ranks] of Object.entries(days)) await writeDay(dir, date, ranks);
  return { dir, history: await readHistory(dir) };
};

test("a new username is found by the GitHub account; everyone else is left alone", () => {
  const last = [{ id: "old-name", ghId: "U_1" }, { id: "carol", ghId: "U_2" }, { id: "gone", ghId: "U_3" }, { id: "lc-dan", ghId: null }];
  expect([...renamedIds(last, new Map([["U_1", "new-name"], ["U_2", "carol"], ["U_4", "eve"]]))]).toEqual([["old-name", "new-name"]]);
});

test("past ranks go along to the new username, on disk too", async () => {
  const { dir, history } = await stored({ "2026-12-01": { "old-name": [5, 2], carol: [1, null] }, "2026-12-08": { "old-name": [4, 2], carol: [1, null] } });
  await rename(dir, history, new Map([["old-name", "new-name"]]));
  expect(await readHistory(dir)).toEqual(history);
  expect(history[0]!.ranks).toEqual({ "new-name": [5, 2], carol: [1, null] });
  expect(rankSeries(history, "2026-12-15", "new-name", 0, 3).map(([, r]) => r)).toEqual([5, 4, 3]);
  expect(movement(history, "2026-12-15", "new-name", 0, 3)).toMatchObject({ d7: 1, isNew: false });
});

test("one takes the name another just left: each keeps their own ranks", async () => {
  const { dir, history } = await stored({ "2026-12-01": { ann: [1, null], ben: [2, null] } });
  await rename(dir, history, new Map([["ann", "zoe"], ["ben", "ann"]]));
  expect(history[0]!.ranks).toEqual({ zoe: [1, null], ann: [2, null] });
});

test("their own ranks win over what was there under the new name", async () => {
  const { dir, history } = await stored({ "2026-12-01": { "new-name": [9, null], "old-name": [5, null] } });
  await rename(dir, history, new Map([["old-name", "new-name"]]));
  expect(history[0]!.ranks).toEqual({ "new-name": [5, null] });
});
