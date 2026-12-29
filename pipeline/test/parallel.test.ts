import { expect, test } from "bun:test";
import { mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { writeJson } from "../src/lib/paths";
import { beside, gate, pool } from "../src/lib/pool";
import { limitWait } from "../src/sources/github";
import { turn } from "../src/sources/leetcode";

test("pool runs everything once, never more than n at a time", async () => {
  let now = 0;
  let most = 0;
  const seen: number[] = [];
  await pool(Array.from({ length: 30 }, (_, i) => i), 4, async (x) => {
    most = Math.max(most, ++now);
    await Bun.sleep(x % 3);
    now--;
    seen.push(x);
  });
  expect(most).toBe(4);
  expect(seen.sort((a, b) => a - b)).toEqual(Array.from({ length: 30 }, (_, i) => i));
});

test("pool stops and reports the first error", async () => {
  let ran = 0;
  await expect(pool(Array.from({ length: 50 }, (_, i) => i), 2, async (x) => {
    ran++;
    await Bun.sleep(1);
    if (x === 3) throw new Error("no");
  })).rejects.toThrow("no");
  await Bun.sleep(60); // long enough for a worker that didn't stop to run on
  expect(ran).toBeLessThan(10);
});

test("a gate lets n through at a time, and a failure gives its place back", async () => {
  const through = gate(4);
  let now = 0;
  let most = 0;
  const all = await Promise.allSettled(
    Array.from({ length: 30 }, (_, i) =>
      through(async () => {
        most = Math.max(most, ++now);
        await Bun.sleep(i % 3);
        now--;
        if (i % 5 === 0) throw new Error("no");
        return i;
      }),
    ),
  );
  expect(most).toBe(4);
  expect(all.filter((r) => r.status === "fulfilled")).toHaveLength(24);
  expect(await through(async () => 1)).toBe(1);
});

test("LeetCode calls made side by side still go one gap apart", async () => {
  const start = Date.now();
  // measured from the start, not between neighbours: on a busy machine one late timer would look like a short gap
  const waited = await Promise.all([0, 1, 2, 3].map(() => turn(40).then(() => Date.now() - start)));
  waited.forEach((ms, i) => expect(ms).toBeGreaterThanOrEqual(i * 40 - 2));
});

test("GitHub's own wait wins over the hourly reset, within 5 s and 15 min", () => {
  const h = (o: Record<string, string>) => new Headers(o);
  expect(limitWait(h({ "retry-after": "60", "x-ratelimit-reset": "9999999999" }))).toBe(60_000);
  expect(limitWait(h({ "x-ratelimit-reset": "100" }), 70_000)).toBe(30_000);
  expect(limitWait(h({ "x-ratelimit-reset": "9999999999" }))).toBe(900_000);
  expect(limitWait(h({}))).toBe(5_000);
});

test("saves made at once land in order and leave no half-written file", async () => {
  const dir = mkdtempSync(join(tmpdir(), "tiu-"));
  const f = join(dir, "a.json");
  await Promise.all([1, 2, 3].map((n) => writeJson(f, { n })));
  expect(await Bun.file(f).json()).toEqual({ n: 3 });
  expect(readdirSync(dir)).toEqual(["a.json"]);
});

test("what goes on beside the rest runs once at a time, and once more when it was asked for meanwhile", async () => {
  const ran: string[] = [];
  let now = 0;
  const go = beside(async (which: string) => {
    expect(++now).toBe(1);
    await Bun.sleep(2);
    now--;
    ran.push(which);
    if (which === "first") throw new Error("no"); // one that fails doesn't take the next with it
  });
  for (const w of ["first", "lost", "last"]) go(w);
  await Bun.sleep(30);
  expect(ran).toEqual(["first", "last"]);
  go("later");
  await Bun.sleep(15);
  expect(ran).toEqual(["first", "last", "later"]);
});
