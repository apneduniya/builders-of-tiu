// The Worker (worker.ts), with Next played by a function that notes what it is asked: what a release draws before anyone asks
// (goLive), and what is sent to a browser that already has it.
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
mock.module("../.next/sheets.mjs", () => ({ default: {}, code: "1" }));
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

// OpenNext decodes an address and unwraps /_next/data/ before it looks for the page, so no list of spellings is complete
test.each([
  "/internal/revalidate/",
  "/%69nternal/revalidate/",
  "/_next/data/some-build/internal/revalidate.json",
  "//internal/revalidate/",
  "/",
])("nothing from outside is sent on to Next but reading: POST %s", async (path) => {
  for (const method of ["POST", "PUT", "DELETE"]) {
    const res = await worker.fetch!(
      new Request(`https://site.test${path}`, {
        method,
        body: JSON.stringify({ tags: ["release"] }),
      }) as never,
      {} as never,
      {} as never,
    );
    expect(res.status).toBe(404);
  }
  expect(paths()).toEqual([]);
});

const kept = new Map<string, Response>();
Object.assign(globalThis, {
  caches: {
    default: {
      match: async (url: string) => kept.get(url)?.clone(),
      put: async (url: string, res: Response) => void kept.set(url, res),
    },
  },
});
const visit = async (path: string, has: string, env = {}) => {
  const res = await worker.fetch!(
    new Request(`https://site.test${path}`, {
      headers: { "if-none-match": has },
    }) as never,
    {
      DATA: {
        get: async (key: string) =>
          key === "avatars/a-96.webp"
            ? { body: "photo", httpEtag: '"photo"', writeHttpMetadata() {} }
            : null,
      },
      ...env,
    } as never,
    { waitUntil() {} } as never,
  );
  return { status: res.status, text: await res.text(), headers: res.headers };
};
const OFF = { SEND_WHOLE: "1" };

test("a photo the browser already has isn't sent again, whether we keep a copy or not", async () => {
  const photo = "/avatars/a-96.webp";
  for (const from of ["the bucket", "our copy"]) {
    const res = await visit(photo, 'W/"photo"');
    expect([res.status, res.text], from).toEqual([304, ""]);
    expect(res.headers.get("etag")).toBe('"photo"');
    expect(res.headers.get("cache-control")).toContain("max-age=86400");
  }
  expect((await visit(photo, '"an older photo"')).text).toBe("photo");
  expect((await visit(photo, '"photo"', OFF)).text).toBe("photo");
  expect((await visit("/avatars/b-96.webp", "*")).status).toBe(404);
});

test("a page isn't either, until the switch says to send everything whole", async () => {
  const tag = (await visit("/", '"old"')).headers.get("etag")!;
  expect((await visit("/", tag)).status).toBe(304);
  const off = await visit("/", tag, OFF);
  expect([off.status, off.text]).toEqual([200, "drawn"]);
  // no name of ours either
  expect(off.headers.has("etag")).toBe(false);
});
