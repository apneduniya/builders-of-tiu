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
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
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
import { AGAIN, kept, SLOW, stepOf, watched } from "./edge-cache";
import { LiveBoard } from "./live";
import { tagsOf } from "./tags-of";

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
  const ask = async (
    path: string,
    {
      headers = {} as HeadersInit,
      answer = { "cache-control": NEXT } as Record<string, string>,
      status = 200,
      method = "GET",
      ms = 100,
      step = 3,
      sure = true,
    } = {},
  ) =>
    (
      await kept(
        new Request(SITE + path, { method, headers }),
        new Response(status === 304 ? null : "x", { status, headers: answer }),
        { step, asked: Date.now() - ms, sure },
      )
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
  ])("%s, by the tags it is drawn from", async (path, tags) => {
    const h = await ask(path);
    expect(h.get(CDN)).toContain("max-age=3600");
    expect(h.get("cache-tag")).toBe(tags);
    // what Next tells a page and its data apart by
    for (const v of ["RSC", "Next-Router-State-Tree", "Next-Url"])
      expect(h.get("vary")).toContain(v);
    // browsers keep the rule they had
    expect(h.get("cache-control")).toBe(NEXT);
  });

  const photo = {
    answer: { "cache-control": "public, max-age=86400, s-maxage=600" },
  };
  test.each([
    ["/avatars/a.b-c-96.webp", "owner:a.b-c"],
    ["/uploads/a-b-0123456789abcdef.webp", "owner:a-b"],
    ["/favicons/example.png", null],
  ])("%s for ten minutes, as before; someone's own goes when their page does", async (path, tag) => {
    const h = await ask(path, photo);
    expect(h.get(CDN)).toContain("max-age=600");
    expect(h.get("cache-tag")).toBe(tag);
  });

  test("a step at a time: first three pages, then all of them, each for a minute; an hour only then", async () => {
    const paths = ["/method/", "/hackathons/", "/", "/rows/github", "/u/a/"];
    const at = (step: number) =>
      Promise.all(paths.map(async (p) => (await ask(p, { step })).get(CDN)));
    const minute = "public, max-age=60, must-revalidate";
    const hour = "public, max-age=3600, must-revalidate";
    const no = "no-store";
    expect(await at(0)).toEqual([no, no, no, no, no]);
    expect(await at(1)).toEqual([minute, minute, no, no, no]);
    expect(await at(2)).toEqual([minute, minute, minute, minute, minute]);
    expect(await at(3)).toEqual([hour, hour, hour, hour, hour]);
    const picture = async (step: number) =>
      (await ask("/avatars/a-96.webp", { ...photo, step })).get(CDN);
    expect(await picture(1)).toBe(no);
    expect(await picture(2)).toBe(minute);
  });

  test("the setting: a step by its number, and nothing for anything else or when the secret is set", () => {
    const step = (EDGE_CACHE?: string, EDGE_CACHE_OFF?: string) =>
      stepOf({ EDGE_CACHE, EDGE_CACHE_OFF } as Env);
    expect(["1", "2", "3"].map((s) => step(s))).toEqual([1, 2, 3]);
    expect([undefined, "", "0", "4", "yes", "33"].map((s) => step(s))).toEqual([
      0, 0, 0, 0, 0, 0,
    ]);
    expect(step("3", "1")).toBe(0);
  });

  // found on disk, so one that is added later is in here by itself
  const under = (dir: string, file: RegExp) =>
    readdirSync(join(import.meta.dir, "..", dir), { recursive: true })
      .map(String)
      .filter((f) => file.test(f))
      .sort();

  test("no address of the API, even if one said it was for everyone", async () => {
    const api = under("functions/api", /\.ts$/).map(
      (f) => `/api/${f.replace(/\.ts$/, "").replace("[[path]]", "x")}`,
    );
    expect(api.length).toBeGreaterThan(12);
    for (const p of [...api, "/api/live"])
      for (const slash of ["", "/"])
        expect((await ask(p + slash)).get(CDN), p).toBe("no-store");
  });

  test("of all the site's pages, these and no others: a new one isn't kept until someone says so", async () => {
    const pages = under("src/app", /(page|route|opengraph-image)\.tsx?$/)
      .map((f) =>
        `/${f}`
          .replace(/(page|route)\.tsx?$/, "")
          .replace(/opengraph-image\.tsx$/, "opengraph-image")
          // a list's address ends in its name
          .replace(/(\.(json|xml|png))\/$/, "$1")
          .replace(/\/\([^)]+\)/g, "")
          .replace(/\[+[.\w]+\]+/g, "x"),
      )
      .sort();
    const not: string[] = [];
    for (const p of pages)
      if ((await ask(p)).get(CDN) === "no-store") not.push(p);
    expect(not).toEqual(NOT_KEPT);
    expect(pages.length).toBeGreaterThan(not.length + 15);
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
      "an answer that doesn't say it is for everyone",
      "/",
      { answer: { "cache-control": "max-age=60" } },
    ],
    [
      "one to be checked each time",
      "/",
      { answer: { "cache-control": "public, no-cache" } },
    ],
    [
      "one that depends on something else",
      "/",
      { answer: { ...page, vary: "rsc, cookie" } },
    ],
    ["one that depends on anything", "/", { answer: { ...page, vary: "*" } }],
    ["one whose tags couldn't be asked about", "/", { sure: false }],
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
  ])("never %s", async (_, path, how) => {
    expect((await ask(path, how)).get(CDN)).toBe("no-store");
  });

  test("never one that began soon and ended late: it is stored at its end", async () => {
    const asked = Date.now();
    const slowly = new ReadableStream(
      {
        async pull(c) {
          setSystemTime(asked + SLOW + 1);
          c.enqueue(new TextEncoder().encode("whole"));
          c.close();
        },
      },
      { highWaterMark: 0 },
    );
    const res = await kept(
      new Request(`${SITE}/`),
      new Response(slowly, { headers: page }),
      { step: 3, asked },
    );
    setSystemTime();
    expect(res.headers.get(CDN)).toBe("no-store");
    expect(await res.text()).toBe("whole");
  });

  test("whether the tags could be asked: what the adapter swallows is noticed, and nothing else changes", async () => {
    let down = false;
    const env = {
      NEXT_TAG_CACHE_DO_SHARDED: {
        idFromName: (name: string) => ({ name }),
        get: (id: object, where: object) => ({
          getTagData: async (tags: string[]) => {
            if (down) throw new Error("overloaded");
            return { id, where, tags };
          },
        }),
      },
      RELEASE_KEY: KEY,
    } as unknown as Env;
    type Stub = { getTagData(tags: string[]): Promise<object> };
    const read = (of: Env) => {
      const tags = of.NEXT_TAG_CACHE_DO_SHARDED!;
      const stub = tags.get(tags.idFromName("a"), { locationHint: "apac" });
      return (stub as unknown as Stub).getTagData(["release"]);
    };
    const { env: seen, failed } = watched(env);
    expect(seen.RELEASE_KEY).toBe(KEY);
    expect(await read(seen)).toEqual(await read(env));
    expect(failed()).toBe(false);
    down = true;
    await expect(read(seen)).rejects.toThrow("overloaded");
    expect(failed()).toBe(true);
    // one visit's trouble is not the next one's
    expect(watched(env).failed()).toBe(false);
  });

  test("the two halves of the setting are never apart, and the live site has neither", () => {
    const config = (name: string) => {
      const text = readFileSync(join(import.meta.dir, "..", name), "utf8");
      return [
        /^\s*"cache": \{ "enabled": true \}/m.test(text),
        /^\s*"vars": .*"EDGE_CACHE": "[123]"/m.test(text),
      ];
    };
    expect(config("wrangler.live.jsonc")).toEqual([true, true]);
    const [cache, told] = config("wrangler.site.jsonc");
    expect(cache).toBe(told!);
    expect(cache).toBe(false);
  });
});

/** Addresses under src/app that Cloudflare is told not to keep: x stands for any name. */
const NOT_KEPT = [
  "/api/new/",
  "/claim/join/",
  "/claim/join/opengraph-image",
  "/claim/result/",
  "/claim/result/opengraph-image",
  "/claim/x/",
  "/claim/x/opengraph-image",
  "/hackathons/x/calendar.ics/",
  "/internal/revalidate/",
  "/me/",
  "/me/opengraph-image",
  "/pages.json",
  "/projects/new/",
  // only /rows/github and /rows/leetcode are
  "/rows/x/",
  "/version.json",
  "/welcome/",
];

const PEOPLE = Array.from({ length: 40 }, (_, i) => `p${i}`);
const BOARDS = ["/", "/leetcode/", "/activity/", "/students/"];
type Shown = { kind: string; path: string; n: number; code: string };

/** The site: what is true, what Next has drawn, the Worker, LiveBoard and the cache. */
async function site({ on = true, again = true, step = "3" } = {}) {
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
    ...(on && { EDGE_CACHE: step }),
    DATA: {
      head: async () => ({}),
      put: async () => void change("release"),
    },
    DB: {
      batch: (all: { first(): Promise<unknown> }[]) =>
        Promise.all(
          all.map(async (one) => ({
            results: [await one.first()].filter(Boolean),
          })),
        ),
      prepare: (sql: string) => ({
        bind: (...v: string[]) => ({
          first: async () => {
            if (/\brate\b/.test(sql)) return { count: 1 };
            // no code asked for, nothing found by instant-join
            if (!/\bclaims\b/.test(sql)) return null;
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
    env,
    deploy: () => {
      code = `v${Number(code.slice(1)) + 1}`;
    },
    rollback: () => {
      code = `v${Number(code.slice(1)) - 1}`;
    },
  };
}
type Site = Awaited<ReturnType<typeof site>>;

/** What was thrown away, each time. Without "shared", which #174 adds to every release: more tags than needed do no harm. */
const thrown = (calls: [{ tags?: string[]; purgeEverything?: boolean }][]) =>
  calls.map(([o]) =>
    o.tags ? o.tags.filter((t) => t !== "shared").sort() : o,
  );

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
    expect(thrown(purge.mock.calls)).toEqual([["owner:p1", "release"]]);
    await wait(s, AGAIN);
    expect(purge).toHaveBeenCalledTimes(2);
    expect(thrown(purge.mock.calls)[1]).toEqual(["owner:p1", "release"]);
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
    expect(thrown(purge.mock.calls)).toEqual([
      ["frame", "profiles", "release"],
    ]);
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

  test("LiveBoard is down: the second time comes from the Worker itself", async () => {
    const s = await site();
    const later = spyOn(globalThis, "setTimeout").mockImplementation(((
      go: () => void,
      ms: number,
    ) => s.clock.at(s.clock.now + ms, go)) as never);
    s.env.LIVE = {
      idFromName: () => "board",
      get: () => ({ fetch: async () => new Response("", { status: 500 }) }),
    } as never;
    const purge = spyOn(s.edge, "purge");
    await now(s, s.save("p1"));
    expect(purge).toHaveBeenCalledTimes(1);
    await wait(s, AGAIN);
    later.mockRestore();
    expect(purge).toHaveBeenCalledTimes(2);
  });

  test("the first step: a save of someone's own page costs none of the account's tries, a release does", async () => {
    const s = await site({ step: "1" });
    const purge = spyOn(s.edge, "purge");
    await now(s, s.save("p1"));
    await wait(s, 60_000);
    for (const [o] of purge.mock.calls)
      expect(o.tags!.some((t) => t.startsWith("owner:"))).toBe(false);
    purge.mockClear();
    await now(s, s.release(["p1"]));
    expect(thrown(purge.mock.calls)).toEqual([["release"]]);
  });

  test("someone who leaves: their page is asked for anew by whoever comes next, near and far", async () => {
    const s = await site();
    for (const place of ["SIN", "CDG"]) await now(s, s.visit("/u/p1/", place));
    await now(s, s.save("p1"));
    for (const place of ["CDG", "SIN"]) {
      const a = await now(s, s.visit("/u/p1/", place));
      expect(a.shows.n).toBe(1);
    }
    expect(s.old).toEqual([]);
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

test("the secret: every copy is left behind at once, nothing new is kept, and nothing is owed", async () => {
  const s = await site();
  await now(s, s.visit("/"));
  expect((await now(s, s.visit("/"))).from).toBe("near");
  // a release whose purge Cloudflare refuses: the old page would stay
  s.edge.refuse = true;
  await now(s, s.release());
  expect((await now(s, s.visit("/"))).shows.n).toBe(0);
  // setting a secret makes a new version of the Worker and puts it live
  s.env.EDGE_CACHE_OFF = "1";
  s.deploy();
  for (let i = 0; i < 3; i++) {
    const a = await now(s, s.visit("/"));
    expect([a.from, a.shows.n]).toEqual(["worker", 1]);
    expect(a.headers.get("cache-control")).toBe(
      "public, max-age=0, must-revalidate",
    );
  }
  await wait(s, 60_000);
  expect([...s.stored.keys()].sort()).toEqual(["site", "version"]);
});

test("a rollback brings that version's copies back: the redraw after it throws them away", async () => {
  const s = await site();
  await now(s, s.visit("/"));
  await now(s, s.visit("/"));
  s.deploy();
  await now(s, s.release());
  s.rollback();
  expect((await now(s, s.visit("/"))).shows.n).toBe(0);
  // what deploy.sh does then
  await now(
    s,
    s.run(
      new Request(`${SITE}/internal/release`, {
        method: "POST",
        headers: { authorization: `Bearer ${KEY}` },
        body: "{}",
      }),
    ),
  );
  expect((await now(s, s.visit("/"))).shows.n).toBe(1);
});

test("a rollback in the first two steps: without that redraw, right again within a minute", async () => {
  const s = await site({ step: "2" });
  await now(s, s.visit("/"));
  s.deploy();
  await now(s, s.release());
  s.rollback();
  await wait(s, 60_000);
  expect((await now(s, s.visit("/"))).shows.n).toBe(1);
});

test("deploy.sh redraws after a rollback where the cache is on, and only there", () => {
  const script = readFileSync(
    join(import.meta.dir, "../../scripts/deploy.sh"),
    "utf8",
  );
  const back = script.match(/^back\(\) \{\n[\s\S]*?^\}/m)![0];
  const run = (config: string, rollback = "true") => {
    const dir = mkdtempSync(join(tmpdir(), "back-"));
    mkdirSync(join(dir, "web"));
    writeFileSync(join(dir, "web", "c.jsonc"), config);
    writeFileSync(join(dir, "env"), `RELEASE_KEY=${KEY}\n`);
    const { stdout, exitCode } = Bun.spawnSync(
      [
        "bash",
        "-c",
        `set -euo pipefail
wrangler() { echo "wrangler $1 $2"; ${rollback}; }
sleep() { :; }
curl() { echo "curl \${*: -1:1}" | sed 's/@.*/key/'; echo "$*" | grep -o 'POST [^ ]*'; }
${back}
back v1; echo "$after"`,
      ],
      {
        env: {
          ...process.env,
          BUILD: dir,
          CONFIG: "c.jsonc",
          SITE,
          LIVE_ENV: join(dir, "env"),
        },
      },
    );
    rmSync(dir, { recursive: true });
    expect(exitCode).toBe(0);
    return stdout.toString();
  };
  const on = '"vars": { "EDGE_CACHE": "1" }';
  expect(run(on)).toContain(`POST ${SITE}/internal/release`);
  expect(run("{}")).not.toContain("POST");
  expect(run("{}")).toContain("The version before it is back.");
  expect(run(on, "false")).not.toContain("POST");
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

describe("the worst that can happen", () => {
  setDefaultTimeout(30_000);

  test("throwing away never works, for the whole hour: in the second step old pages last a minute", async () => {
    const s = await site({ step: "2" });
    s.edge.refuse = true;
    await hour(s);
    expect(s.edge.purges.taken).toBe(0);
    expect(s.old.length).toBeGreaterThan(0);
    // a minute, and what was being drawn when the change came
    expect(Math.max(...s.old)).toBeLessThan(60_000 + SLOW + 1_000);
  });

  test("one person saves 60 times in a minute, the most the API allows an hour: others wait seconds, not an hour", async () => {
    const s = await site();
    for (let i = 0; i < 60; i++)
      s.clock.at(s.start + i * 1_000, () => void s.save("p1"));
    // someone else changes something in the middle of it
    s.clock.at(s.start + 45_000, () => void s.save("p2"));
    for (let i = 0; i < 90; i++)
      s.clock.at(
        s.start + i * 1_000 + 500,
        () => void s.visit(`/u/p${1 + (i % 2)}/`),
      );
    await wait(s, 120_000);
    expect(s.edge.purges.refused).toBeGreaterThan(0);
    expect(Math.max(0, ...s.old)).toBeLessThan(40_000);
    expect((await now(s, s.visit("/u/p1/"))).shows.n).toBe(60);
    expect((await now(s, s.visit("/u/p2/"))).shows.n).toBe(1);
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
