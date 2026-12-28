// Cloudflare's cache in front of the Worker (edge-cache.ts): what it is told about every kind of answer, and an hour of
// releases, saves and visits through a stand-in for it (test/worker/edge.ts). The Worker and LiveBoard are the real ones;
// Next is a function that draws what is true at that moment, slowly.
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  mock,
  setDefaultTimeout,
  setSystemTime,
  spyOn,
  test,
} from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  type Answer,
  Clock,
  countSigning,
  Edge,
  keptFor,
  stopCounting,
} from "../test/worker/edge";
import { type Env, sessionCookies } from "./core";
import { AGAIN, kept, SLOW, tagsOf } from "./edge-cache";
import { LiveBoard } from "./live";

let next: (req: Request) => Promise<Response>;
mock.module("../.open-next/worker.js", () => ({
  default: { fetch: (req: Request) => next(req) },
  DOQueueHandler: class {},
  DOShardedTagCache: class {},
}));
mock.module("../.next/sheets.mjs", () => ({ default: {}, code: "1" }));
// a Worker of its own: other tests have one with another Next
const own = "../worker?edge-cache";
const { default: worker } = (await import(own)) as {
  default: Required<ExportedHandler<Env>>;
};

const SITE = "https://site.test";
const KEY = "k".repeat(32);
const NEXT = "s-maxage=31536000, stale-while-revalidate=2592000";
const CDN = "cloudflare-cdn-cache-control";
const HOUR = 3_600_000;

const quiet = spyOn(console, "error");
beforeAll(countSigning);
beforeEach(() => {
  quiet.mockReset();
  quiet.mockImplementation(() => {});
});
afterAll(() => {
  quiet.mockRestore();
  stopCounting();
  setSystemTime();
});

describe("what may be kept", () => {
  const ask = (
    path: string,
    {
      headers = {} as HeadersInit,
      answer = { "cache-control": NEXT } as Record<string, string>,
      status = 200,
      method = "GET",
      ms = 100,
    } = {},
  ) =>
    kept(
      new Request(SITE + path, { method, headers }),
      new Response(status === 304 ? null : "x", { status, headers: answer }),
      ms,
    ).headers;

  test.each([
    ["/", "release,frame"],
    ["/?utm_source=share", "release,frame"],
    ["/leetcode/", "release,frame"],
    ["/projects/", "release,frame"],
    ["/hackathons/example-jam/", "release,frame"],
    ["/opengraph-image", "release,frame"],
    ["/students/opengraph-image/", "release,frame"],
    ["/rows/github", "release,frame"],
    ["/search-index.json", "release,frame"],
    ["/activity.xml", "release,frame"],
    ["/u/a.b-c/", "owner:a.b-c,profiles,frame"],
    ["/u/alice/badge.png", "owner:alice,profiles,frame"],
    ["/u/alice/p/a-repo/", "owner:alice,profiles,frame"],
    ["/u/alice/p/a-repo/opengraph-image", "owner:alice,profiles,frame"],
    ["/u/alice/e/1-x/", "owner:alice,profiles,frame,release"],
  ])("%s, by the tags it is drawn from", (path, tags) => {
    const h = ask(path);
    expect(h.get(CDN)).toContain("max-age=3600");
    expect(h.get("cache-tag")).toBe(tags);
    // what Next tells a page and its data apart by
    for (const v of ["RSC", "Next-Router-State-Tree", "Next-Url"])
      expect(h.get("vary")).toContain(v);
    // browsers keep the rule they had
    expect(h.get("cache-control")).toBe(NEXT);
  });

  test("a photo for ten minutes, as before", () => {
    const h = ask("/avatars/a-96.webp", {
      answer: { "cache-control": "public, max-age=86400, s-maxage=600" },
    });
    expect(h.get(CDN)).toContain("max-age=600");
  });

  const page = { "cache-control": NEXT };
  test.each<[string, string, Parameters<typeof ask>[1]]>([
    ["the API", "/api/me", {}],
    ["who is new", "/api/new", {}],
    ["settings", "/me/", {}],
    ["claiming", "/claim/alice/", {}],
    ["what a tab asks before it moves on", "/version.json", {}],
    ["the same for profiles", "/pages.json", {}],
    ["our own addresses", "/internal/release", {}],
    ["an address nobody thought of", "/new-page/", {}],
    ["an id written another way", "/u/al%69ce/", {}],
    ["a 404", "/u/nobody/", { status: 404 }],
    ["a redirect", "/u/alice/", { status: 308 }],
    ["an error", "/", { status: 500 }],
    ["a cookie", "/", { answer: { ...page, "set-cookie": "a=b" } }],
    ["private", "/", { answer: { "cache-control": "private" } }],
    ["no rule at all", "/", { answer: {} }],
    [
      "a page Next is about to replace",
      "/",
      {
        answer: { ...page, "x-opennext-cache": "STALE" },
      },
    ],
    ["a signed request", "/", { headers: { authorization: "Bearer x" } }],
    ["the adapter's own", "/", { headers: { "x-prerender-revalidate": "x" } }],
    ["a POST", "/", { method: "POST" }],
    ["one that took too long", "/", { ms: SLOW + 1 }],
  ])("never %s", (_, path, how) => {
    expect(ask(path, how).get(CDN)).toBe("no-store");
  });

  test("the two halves of the setting are never apart, and the live site has neither", () => {
    const config = (name: string) => {
      const text = readFileSync(join(import.meta.dir, "..", name), "utf8");
      return [
        /^\s*"cache": \{ "enabled": true \}/m.test(text),
        /^\s*"vars": .*"EDGE_CACHE": "1"/m.test(text),
      ];
    };
    expect(config("wrangler.live.jsonc")).toEqual([true, true]);
    const [cache, told] = config("wrangler.site.jsonc");
    expect(cache).toBe(told!);
    expect(cache).toBe(false);
  });
});

const PEOPLE = Array.from({ length: 40 }, (_, i) => `p${i}`);
const BOARDS = ["/", "/leetcode/", "/activity/", "/students/"];
type Shown = { kind: string; path: string; n: number; code: string };

/** The site: what is true, what Next has drawn, the Worker, LiveBoard and the cache. */
async function site({ on = true, again = true } = {}) {
  const clock = new Clock();
  const start = clock.now;
  let seed = 7;
  const dice = () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };
  let code = "v1";
  /** "release" or a person -> how often it changed; what a page shows of it */
  const truth = new Map<string, number>();
  const change = (what: string) => truth.set(what, (truth.get(what) ?? 0) + 1);
  const subject = (path: string) =>
    path.match(/^\/u\/([^/]+)/)?.[1] ?? "release";

  // Next and its own cache, which asks its tags every time (ADR 0015)
  const marks = new Map<string, number>();
  const drawn = new Map<string, { at: number; n: number }>();
  let slowest = 2_500;
  next = async (req) => {
    const { pathname: path } = new URL(req.url);
    if (path.startsWith("/internal/revalidate")) {
      const { tags } = (await req.json()) as { tags: string[] };
      await clock.sleep(80);
      for (const t of tags) marks.set(t, clock.now);
      return Response.json({});
    }
    const tags = tagsOf(path) ?? ["release"];
    const at = clock.now;
    await clock.sleep(40);
    let page = drawn.get(`${code} ${path}`);
    if (!page || tags.some((t) => (marks.get(t) ?? 0) > page!.at)) {
      page = { at, n: truth.get(subject(path)) ?? 0 };
      await clock.sleep(300 + dice() * (slowest - 300));
      drawn.set(`${code} ${path}`, page);
    } else await clock.sleep(30 + dice() * 300);
    const kind = req.headers.get("rsc") ? "data" : "page";
    return new Response(JSON.stringify({ kind, path, n: page.n, code }), {
      headers: { "cache-control": NEXT },
    });
  };

  const env = {
    RELEASE_KEY: KEY,
    SESSION_KEY: KEY,
    GITHUB_CLIENT_ID: "id",
    GITHUB_CLIENT_SECRET: "secret",
    ...(on && { EDGE_CACHE: "1" }),
    DATA: {
      head: async () => ({}),
      put: async () => void change("release"),
    },
    DB: {
      batch: async (all: unknown[]) => all.map(() => ({ results: [] })),
      prepare: (sql: string) => ({
        bind: (...v: string[]) => ({
          first: async () => {
            if (sql.includes("rate")) return { count: 1 };
            const id = v.at(-1)!;
            if (sql.startsWith("UPDATE claims")) change(id);
            return { github_id: id, person_id: id, login: id, v: 1 };
          },
          run: async () => ({}),
        }),
      }),
    },
  } as unknown as Env;

  const run = (req: Request) =>
    worker.fetch(req as never, env, {
      waitUntil() {},
      ...(on && { cache: { purge: (o: object) => edge.purge(o) } }),
    } as never);
  const edge: Edge = new Edge(clock, run, () => code, on);
  env.WORKER_SELF_REFERENCE = {
    fetch: async (url: string, init?: RequestInit) => {
      const a = await edge.fetch(new Request(url, init), "SIN");
      return new Response(a.body, { status: a.status, headers: a.headers });
    },
  } as unknown as Fetcher;

  Object.assign(globalThis, { WebSocketRequestResponsePair: class {} });
  const stored = new Map<string, unknown>();
  let alarm: number | null = null;
  const storage = {
    get: async (k: string) => stored.get(k),
    put: async (k: string | object, v: unknown) => {
      for (const [a, b] of typeof k === "string" ? [[k, v]] : Object.entries(k))
        stored.set(a as string, b);
    },
    delete: async (k: string) => stored.delete(k),
    list: async ({ prefix }: { prefix: string }) =>
      new Map([...stored].filter(([k]) => k.startsWith(prefix))),
    getAlarm: async () => alarm,
    setAlarm: async (at: number) => {
      alarm = at;
      clock.at(at, () => {
        if (alarm !== at) return;
        alarm = null;
        if (again) void board.alarm();
      });
    },
  };
  const board = new LiveBoard(
    {
      storage,
      setWebSocketAutoResponse() {},
      getWebSockets: () => [],
    } as never,
    env,
  );
  env.LIVE = {
    idFromName: () => "board",
    get: () => ({
      fetch: async (url: string, init: RequestInit) => {
        await clock.sleep(30);
        return board.fetch(new Request(url, init));
      },
    }),
  } as never;

  /** what -> when each of its changes had been answered: from then on everyone has to see it */
  const told = new Map<string, number[]>();
  const changed = async (what: string, req: Request) => {
    const res = await run(req);
    expect(res.status).toBe(200);
    told.set(what, [...(told.get(what) ?? []), clock.now]);
  };
  const release = (profiles: string[] = []) => {
    for (const id of profiles) change(id);
    const done = changed(
      "release",
      new Request(`${SITE}/internal/release`, {
        method: "POST",
        headers: { authorization: `Bearer ${KEY}` },
        body: JSON.stringify({ version: "v", profiles, frame: false }),
      }),
    );
    return done.then(() => {
      for (const id of profiles)
        told.set(id, [...(told.get(id) ?? []), clock.now]);
    });
  };
  const cookies = new Map<string, string>();
  for (const id of PEOPLE)
    cookies.set(
      id,
      (
        await sessionCookies(env, new Request(SITE), {
          github_id: id,
          person_id: id,
          v: 1,
        })
      )[0]!.split(";")[0]!,
    );
  const signedIn = (id: string) => ({
    cookie: cookies.get(id)!,
    origin: SITE,
    "content-type": "application/json",
  });
  const save = (id: string) =>
    changed(
      id,
      new Request(`${SITE}/api/me`, {
        method: "PATCH",
        headers: signedIn(id),
        body: JSON.stringify({ dept: "CSE" }),
      }),
    );

  const seen = { near: 0, far: 0, worker: 0 };
  /** how old each old page was: ms since the change it lacks had been answered */
  const old: number[] = [];
  const visit = async (
    path: string,
    place = "SIN",
    headers: Record<string, string> = {},
  ): Promise<Answer & { shows: Shown }> => {
    const what = subject(path);
    const asked = clock.now;
    const live = code;
    const must = (told.get(what) ?? []).filter((t) => t <= asked);
    const a = await edge.fetch(new Request(SITE + path, { headers }), place);
    seen[a.from]++;
    const shows = JSON.parse(a.body) as Shown;
    expect(shows.path).toBe(path);
    expect(shows.kind).toBe(headers.rsc ? "data" : "page");
    // never old HTML with new scripts
    expect(shows.code >= live).toBe(true);
    if (shows.n < must.length) old.push(asked - must[shows.n]!);
    return { ...a, shows };
  };
  return {
    clock,
    start,
    dice,
    edge,
    run,
    visit,
    release,
    save,
    signedIn,
    seen,
    old,
    stored,
    slow: (ms: number) => {
      slowest = ms;
    },
    deploy: () => {
      code = `v${Number(code.slice(1)) + 1}`;
    },
  };
}
type Site = Awaited<ReturnType<typeof site>>;

/** Lets everything that was started finish. */
const wait = async (s: Site, ms: number) => s.clock.until(s.clock.now + ms);
async function now<T>(s: Site, p: Promise<T>, ms = 4_000): Promise<T> {
  await wait(s, ms);
  return p;
}

describe("throwing copies away", () => {
  test("after a release: its tags at once, and once more a little later", async () => {
    const s = await site();
    const purge = spyOn(s.edge, "purge");
    await now(s, s.release(["p1"]));
    expect(purge.mock.calls).toEqual([[{ tags: ["release", "owner:p1"] }]]);
    await wait(s, AGAIN);
    expect(purge).toHaveBeenCalledTimes(2);
    expect(new Set(purge.mock.calls[1]![0].tags)).toEqual(
      new Set(["release", "owner:p1"]),
    );
    await wait(s, HOUR);
    expect(purge).toHaveBeenCalledTimes(2);
    // nothing is owed any more
    expect([...s.stored.keys()].sort()).toEqual(["site", "version"]);
  });

  test("after an owner's save: their pages, before they get their answer", async () => {
    const s = await site();
    await now(s, s.visit("/u/p1/"));
    const purge = spyOn(s.edge, "purge");
    let answered = false;
    const saved = s.save("p1").then(() => {
      answered = true;
    });
    while (!purge.mock.calls.length) {
      expect(answered).toBe(false);
      await wait(s, 5);
    }
    await now(s, saved);
    expect(purge.mock.calls[0]![0].tags).toContain("owner:p1");
    expect((await now(s, s.visit("/u/p1/"))).shows.n).toBe(1);
  });

  test("after a deploy: everything drawn, and more than 100 people in one request", async () => {
    const s = await site();
    const purge = spyOn(s.edge, "purge");
    const post = (body: object) =>
      s.run(
        new Request(`${SITE}/internal/release`, {
          method: "POST",
          headers: { authorization: `Bearer ${KEY}` },
          body: JSON.stringify(body),
        }),
      );
    await now(s, post({}));
    expect(purge.mock.calls[0]![0]).toEqual({
      tags: ["release", "frame", "profiles"],
    });
    await wait(s, AGAIN);
    purge.mockClear();
    const many = Array.from({ length: 101 }, (_, i) => `q${i}`);
    await now(s, post({ again: many }));
    await wait(s, AGAIN);
    expect(purge.mock.calls).toEqual([
      [{ purgeEverything: true }],
      [{ purgeEverything: true }],
    ]);
  });

  test("refused: said in the log, and tried until it is taken", async () => {
    const s = await site();
    await now(s, s.visit("/"));
    s.edge.refuse = true;
    await now(s, s.release());
    expect(quiet.mock.calls[0]![0]).toContain("not thrown away");
    // meanwhile a visitor still gets the page from before
    expect((await now(s, s.visit("/"))).shows.n).toBe(0);
    await wait(s, 60_000);
    s.edge.refuse = false;
    await wait(s, 13_000);
    expect((await now(s, s.visit("/"))).shows.n).toBe(1);
  });

  test("a purge that throws, or a LiveBoard that is down, loses nobody's save", async () => {
    const s = await site();
    spyOn(s.edge, "purge").mockRejectedValue(new Error("down"));
    await now(s, s.save("p1"));
    expect(quiet).toHaveBeenCalled();
  });

  test("nobody outside can ask for it", async () => {
    const s = await site();
    const purge = spyOn(s.edge, "purge");
    const headers = { authorization: "Bearer wrong" };
    const res = await now(
      s,
      s.run(
        new Request(`${SITE}/internal/purge`, {
          method: "POST",
          headers,
          body: '["release"]',
        }),
      ),
    );
    expect(res.status).toBe(404);
    expect(purge).not.toHaveBeenCalled();
  });
});

test("a page and its data are never taken for each other, and neither is a page for another", async () => {
  const s = await site();
  const rsc = { rsc: "1", "next-router-state-tree": "a" };
  for (let i = 0; i < 2; i++)
    for (const h of [
      {},
      rsc,
      { ...rsc, "next-router-prefetch": "1" },
    ] as Record<string, string>[])
      await now(s, s.visit("/students/", "SIN", h));
  // each was drawn once and then kept; visit() looks at what came
  expect(s.seen).toEqual({ near: 3, far: 0, worker: 3 });
});

test("signed in: settings are never kept, and never someone else's", async () => {
  const s = await site();
  for (const id of ["p1", "p2", "p1"]) {
    const a = await now(
      s,
      s.edge.fetch(
        new Request(`${SITE}/api/me`, { headers: s.signedIn(id) }),
        "SIN",
      ),
    );
    expect([a.from, a.status]).toEqual(["worker", 200]);
    expect(JSON.parse(a.body).personId).toBe(id);
  }
  const out = await now(s, s.edge.fetch(new Request(`${SITE}/api/me`), "SIN"));
  expect([out.from, out.status]).toEqual(["worker", 401]);
});

test("turned off: no answer changes, nothing is thrown away, and the address isn't there", async () => {
  const s = await site({ on: false });
  const purge = spyOn(s.edge, "purge");
  const res = await now(s, s.run(new Request(`${SITE}/`)));
  for (const h of [CDN, "cache-tag", "vary"])
    expect(res.headers.has(h)).toBe(false);
  expect(res.headers.get("cache-control")).toBe(
    "public, max-age=0, must-revalidate",
  );
  await now(s, s.release(["p1"]));
  await now(s, s.save("p1"));
  await wait(s, 60_000);
  expect(purge).not.toHaveBeenCalled();
  expect(s.stored.has("site")).toBe(false);
  const post = new Request(`${SITE}/internal/purge`, {
    method: "POST",
    headers: { authorization: `Bearer ${KEY}` },
    body: "[]",
  });
  expect((await now(s, s.run(post))).status).toBe(404);
});

/** An hour: a release every three minutes, saves, and visitors who come just when it is awkward. */
async function hour(s: Site, { visits = 200, deploys = false } = {}) {
  const { clock, dice, start } = s;
  const pick = <T>(of: T[]) => of[Math.floor(dice() * of.length)]!;
  const going: Promise<unknown>[] = [];
  const at = (t: number, go: () => Promise<unknown>) =>
    clock.at(start + t, () => void going.push(go()));
  const come = (t: number, path: string) =>
    at(t, () =>
      s.visit(
        path,
        pick(["SIN", "SIN", "MRS", "CDG", "BOM"]),
        dice() < 0.3 ? { rsc: "1" } : {},
      ),
    );
  const around = (t: number, path: string) => {
    for (let i = 0; i < 6; i++)
      come(Math.max(0, t - 2_500 + dice() * 9_000), path);
  };
  for (let t = 60_000; t < HOUR; t += 180_000) {
    const who = [pick(PEOPLE), pick(PEOPLE)].filter(
      (p, i, a) => a.indexOf(p) === i,
    );
    at(t, () => s.release(who));
    around(t, pick(BOARDS));
    around(t, `/u/${who[0]}/`);
  }
  for (let i = 0; i < 12; i++) {
    const t = 130_000 + i * 290_000;
    const who = pick(PEOPLE);
    at(t, () => s.save(who));
    around(t, `/u/${who}/`);
  }
  if (deploys)
    for (const t of [1_000_000, 2_200_000]) at(t, async () => s.deploy());
  for (let i = 0; i < visits; i++)
    come(dice() * HOUR, dice() < 0.7 ? pick(BOARDS) : `/u/${pick(PEOPLE)}/`);
  await clock.until(start + HOUR + 60_000);
  await Promise.all(going);
}

describe("an hour of releases, saves and visits", () => {
  // each plays some hundreds of visits, which a busy machine needs a while for
  setDefaultTimeout(30_000);
  // the test asks for the very seconds around each change, where a visit is most likely to go wrong
  const WORST = AGAIN + 1_000;

  test("nobody sees a page older than a few seconds, and few see even that", async () => {
    const s = await site();
    await hour(s, { deploys: true });
    const all = s.seen.near + s.seen.far + s.seen.worker;
    expect(Math.max(0, ...s.old)).toBeLessThan(WORST);
    expect(s.old.length / all).toBeLessThan(0.05);
    expect(s.edge.purges.refused).toBe(0);
    expect(s.seen.near + s.seen.far).toBeGreaterThan(all / 3);
  });

  test("without the cache, nobody ever does: the test itself is right", async () => {
    const s = await site({ on: false });
    await hour(s);
    expect(s.old).toEqual([]);
  });

  test("without the second time an old page stays: the test would notice", async () => {
    const s = await site({ again: false });
    await hour(s);
    expect(Math.max(0, ...s.old)).toBeGreaterThan(WORST);
  });

  test("refused for two minutes: old until it is taken again, and no longer", async () => {
    const s = await site();
    const refused = 120_000;
    s.clock.at(s.start + 1_130_000, () => {
      s.edge.refuse = true;
    });
    s.clock.at(s.start + 1_130_000 + refused, () => {
      s.edge.refuse = false;
    });
    await hour(s);
    expect(s.edge.purges.refused).toBeGreaterThan(0);
    expect(Math.max(0, ...s.old)).toBeLessThan(refused + 14_000);
  });
});

test("the stand-in keeps what says nothing, as Cloudflare does", () => {
  const req = new Request(SITE);
  const secs = (status: number, headers = {}) =>
    keptFor(
      req,
      new Response(status === 204 ? null : "x", { status, headers }),
    );
  expect([secs(200), secs(301), secs(404), secs(500)]).toEqual([
    7200, 1200, 180, 0,
  ]);
  expect(secs(200, { "cache-control": NEXT, [CDN]: "no-store" })).toBe(0);
});
