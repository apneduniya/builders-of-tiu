// What a release draws before anyone asks (goLive in worker.ts), with Next played by a function that notes what it is asked.
import { beforeEach, expect, mock, spyOn, test } from "bun:test";

type Asked = { path: string; done: () => void; fail: () => void };
let asked: Asked[] = [];
/** these stay unfinished until the test says so; everything else is drawn at once */
const LISTS = ["/rows/github/", "/search-index.json", "/claim-index.json"];
const JOINING = ["/claim/join/", "/welcome/"];
const LINKED = ["/activity/", "/projects/", "/students/"];
/** a release that leaves the frame as it was, and one that doesn't */
const RELEASED = [...LISTS, ...LINKED];
const LATER = [...LISTS, ...JOINING, ...LINKED];
mock.module("../.open-next/worker.js", () => ({
  default: {
    fetch: (req: Request) => {
      const path = new URL(req.url).pathname;
      return new Promise<Response>((resolve, reject) => {
        const done = () => resolve(new Response("drawn"));
        asked.push({ path, done, fail: () => reject(new Error("no")) });
        if (!LATER.includes(path)) done();
      });
    },
  },
  DOQueueHandler: class {},
  DOShardedTagCache: class {},
}));
mock.module("../.next/sheets.mjs", () => ({ default: {} }));
const { default: worker } = await import("../worker");

const KEY = "k".repeat(32);
const paths = () => asked.map((a) => a.path);
const settle = () => new Promise((r) => setTimeout(r));
let later: Promise<unknown>[] = [];
beforeEach(() => {
  asked = [];
  later = [];
});

const goLive = (body: object) =>
  worker.fetch!(
    new Request("https://site.test/internal/release", {
      method: "POST",
      headers: { Authorization: `Bearer ${KEY}` },
      body: JSON.stringify(body),
    }) as never,
    {
      RELEASE_KEY: KEY,
      DATA: { head: async () => ({}), put: async () => {} },
      LIVE: {
        idFromName: () => "board",
        get: () => ({
          fetch: async () => {
            asked.push({ path: "tabs told", done() {}, fail() {} });
            return Response.json({ tabs: 3 });
          },
        }),
      },
    } as never,
    { waitUntil: (p: Promise<unknown>) => later.push(p) } as never,
  );

const BEFORE = ["/internal/revalidate/", "/", "/leetcode/"];

test("a release answers without waiting for the lists and the other pages, then draws them one at a time", async () => {
  const res = await goLive({ version: "v2", profiles: [], frame: false });
  // answered and the tabs told, with not one of them finished
  expect(await res.json()).toEqual({ live: "v2", tabs: 3 });
  for (let i = 0; i < RELEASED.length; i++) {
    await settle();
    expect(paths()).toEqual([
      ...BEFORE,
      "tabs told",
      ...RELEASED.slice(0, i + 1),
    ]);
    asked.at(-1)!.done();
  }
  await Promise.all(later);
  expect(paths()).toHaveLength(BEFORE.length + 1 + RELEASED.length);
});

test("one that fails changes neither the answer nor what is drawn after it", async () => {
  const log = spyOn(console, "error").mockImplementation(() => {});
  const res = await goLive({ version: "v2" });
  expect(res.status).toBe(200);
  for (const _ of LATER) {
    await settle();
    asked.at(-1)!.fail();
  }
  await Promise.all(later); // rejects if one got out
  expect(paths().slice(-LATER.length)).toEqual(LATER);
  expect(log).toHaveBeenCalledTimes(LATER.length);
  log.mockRestore();
});

// as a visitor asks for them: with the slash, or what is kept is a redirect. {} is a deploy
test.each([
  {},
  { version: "v2", profiles: [], frame: true },
])("the two pages of joining come after the lists and before the other pages, one at a time: %j", async (body) => {
  await goLive(body);
  asked = asked.filter((a) => LATER.includes(a.path));
  for (let i = 0; i < LATER.length; i++) {
    await settle();
    expect(paths()).toEqual(LATER.slice(0, i + 1));
    asked.at(-1)!.done();
  }
  await Promise.all(later);
  expect(paths()).toEqual(LATER);
});

test("a deploy draws them too, a few people's own pages don't", async () => {
  await goLive({});
  expect(paths()).toEqual([...BEFORE, LISTS[0]!]);
  asked = [];
  later = [];
  await goLive({ again: ["alice"] });
  await settle();
  expect(paths()).toEqual(BEFORE);
  expect(later).toHaveLength(0);
});
