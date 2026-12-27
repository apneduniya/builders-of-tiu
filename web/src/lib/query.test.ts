import { afterEach, expect, test } from "bun:test";
import type { Me } from "@/features/claim/client";
import { makeQueryClient, meQuery } from "./query";

const real = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = real;
});

/** /api/me answers with these, one after another; what the tab makes of each. */
async function tab(...answers: Partial<Me>[]) {
  const client = makeQueryClient();
  const seen: unknown[] = [];
  for (const a of answers) {
    globalThis.fetch = (async () =>
      Response.json({ personId: "asha", ...a })) as unknown as typeof fetch;
    seen.push((await client.fetchQuery(meQuery))?.instant);
  }
  return seen;
}
const score = { name: "Asha", rank: 4 } as Me["instant"];

test("a joiner's score stays in an open tab when a release takes over from it", async () => {
  expect(
    await tab(
      { instant: "waiting" },
      { instant: score },
      { instant: null },
      { instant: null },
    ),
  ).toEqual(["waiting", score, score, score]);
});

test("a tab that never saw a score has none to keep", async () => {
  expect(await tab({ instant: "waiting" }, { instant: null })).toEqual([
    "waiting",
    null,
  ]);
  expect(await tab({ instant: null })).toEqual([null]);
});

test("someone else signing in doesn't get it, and joining again starts over", async () => {
  expect(
    await tab({ instant: score }, { personId: "ravi", instant: null }),
  ).toEqual([score, null]);
  expect(await tab({ instant: score }, { instant: "waiting" })).toEqual([
    score,
    "waiting",
  ]);
});
