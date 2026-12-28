// The adapter's own cache, tags and shortcut for finished pages, as open-next.config.ts sets them up, over a bucket, a copy
// nearby and Durable Objects that write down who asks.
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  mock,
  setSystemTime,
  spyOn,
  test,
} from "bun:test";
import { AsyncLocalStorage } from "node:async_hooks";
import r2IncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache";
import { withRegionalCache } from "@opennextjs/cloudflare/overrides/incremental-cache/regional-cache";
import type { newestPage } from "./page-cache";
import type { ownTagsOnly } from "./tag-cache";

type Pages = ReturnType<typeof newestPage>;
type Tags = ReturnType<typeof ownTagsOnly>;

// what the adapter reads from the build: one page
mock.module("@opennextjs/aws/adapters/config/index.js", () => ({
  NextConfig: { trailingSlash: true },
  PrerenderManifest: {
    routes: { "/students": { srcRoute: "/students", dataRoute: "/s.rsc" } },
    dynamicRoutes: {},
  },
  AppPathsManifest: { "/students/page": "app/students/page.js" },
  RoutesManifest: {
    locales: [],
    routes: { static: [], dynamic: [], data: { static: [], dynamic: [] } },
  },
  ...Object.fromEntries(
    [
      "BuildId",
      "HtmlPages",
      "ConfigHeaders",
      "PagesManifest",
      "AppPathsManifestKeys",
      "MiddlewareManifest",
      "AppPathRoutesManifest",
      "FunctionsConfigManifest",
    ].map((name) => [name, {}]),
  ),
}));

let asked: string[] = [];
let bucketIs: "up" | "down" | "empty" = "up";
/** what a write to the bucket waits for */
let writing: Promise<void> | null = null;
/** something that happens while the bucket is being read */
let meanwhile: (() => Promise<void>) | null = null;
const files = new Map<string, { text: string; uploaded: Date }>();
const bucket = {
  async get(key: string) {
    asked.push("r2 get");
    const file = files.get(key);
    await meanwhile?.();
    if (bucketIs === "down") throw new Error("R2 is down");
    return file && bucketIs === "up"
      ? { json: async () => JSON.parse(file.text), uploaded: file.uploaded }
      : null;
  },
  async put(key: string, text: string) {
    asked.push("r2 put");
    await writing;
    files.set(key, { text, uploaded: new Date() });
  },
};

/** What is kept in each part of the world, and where the visitor is. */
const kept = {
  here: new Map<string, string>(),
  there: new Map<string, string>(),
};
let place: keyof typeof kept = "here";
const nearby = {
  async match(url: string) {
    asked.push("near");
    const text = kept[place].get(url);
    return text && new Response(text);
  },
  put: async (url: string, res: Response) =>
    void kept[place].set(url, await res.text()),
  async delete(url: string) {
    if (stuck) throw new Error("the copy can't be thrown away");
    return kept[place].delete(url);
  },
};
let stuck = false;

const rows = new Map<string, unknown>();
let tagsAreUp = true;
const objects = {
  idFromName: (name: string) => name,
  get: (name: string) => ({
    async getTagData(tags: string[]) {
      asked.push("tags");
      if (!tagsAreUp) throw new Error("no answer");
      return Object.fromEntries(
        tags.flatMap((t) => {
          const row = rows.get(`${name} ${t}`);
          return row ? [[t, row]] : [];
        }),
      );
    },
    async writeTags(tags: { tag: string; stale: number; expire: number }[]) {
      for (const { tag, ...row } of tags)
        rows.set(`${name} ${tag}`, { revalidatedAt: row.stale, ...row });
    },
  }),
};

// what the adapter finds around it on Cloudflare; put back afterwards, since all test files share it
let later: Promise<unknown>[] = [];
const env: Record<string, unknown> = {
  NEXT_INC_CACHE_R2_BUCKET: bucket,
  NEXT_TAG_CACHE_DO_SHARDED: objects,
};
/** What the Worker sets up for one visit; the shortcut in front and Next both see it. */
const visit = () => ({
  env,
  ctx: { waitUntil: (p: Promise<unknown>) => void later.push(p) },
  cf: { continent: "AS" },
});
const visits = new AsyncLocalStorage<ReturnType<typeof visit>>();
const CONTEXT = Symbol.for("__cloudflare-context__");
const around: Record<string | symbol, unknown> = {
  nextVersion: "16.5.3",
  openNextConfig: { dangerous: {} },
  __openNextAls: new AsyncLocalStorage(),
  caches: { open: async () => nearby },
  [CONTEXT]: null,
  incrementalCache: null,
  tagCache: null,
};
const all = globalThis as unknown as typeof around;
const names = Reflect.ownKeys(around);
const before = names.map((k) => Object.getOwnPropertyDescriptor(all, k));

let site: () => Pages;
let tags: Tags;
/** the same without newestPage */
let plain: () => Pages;
let ask: () => Promise<{ by: string; shown: string; asked: string[] }>;
let headers: Record<string, string> = {};
/** something that happens after the look in front, before Next looks */
let between: (() => Promise<unknown>) | null = null;
/** what the page shows when it is drawn */
let now = "";

// the adapter logs every call that fails, and here they are meant to
const quiet = spyOn(console, "error");

beforeAll(async () => {
  quiet.mockImplementation(() => {});
  Object.assign(all, around);
  Object.defineProperty(all, CONTEXT, {
    get: () => visits.getStore() ?? visit(),
    configurable: true,
  });
  // a config of its own: the one other tests use was set up without these around it
  const fresh = "../open-next.config?page-cache";
  const { default: config } = await import(fresh);
  site = config.default.override.incrementalCache;
  tags = config.default.override.tagCache();
  const cache = withRegionalCache(r2IncrementalCache, { mode: "long-lived" });
  plain = () => cache;

  const { cacheInterceptor } = await import(
    "@opennextjs/aws/core/routing/cacheInterceptor.js"
  );
  const { runWithOpenNextRequestContext: request } = await import(
    "@opennextjs/aws/utils/promise.js"
  );
  const { getRouteCacheKey } = await import(
    "@opennextjs/aws/utils/routeCacheKey.js"
  );
  const { default: Handler } = await import(
    "@opennextjs/aws/adapters/cache.js"
  );
  const next = new Handler();
  const key = getRouteCacheKey("/students", {
    kind: "APP_PAGE",
    sourceRoute: "/students/page",
  } as never);
  const own = { isISRRevalidation: false, waitUntil: undefined };

  /** One visit, as the Worker answers it: from the cache, or by Next, which keeps notes of its own for the request. */
  ask = () => visits.run(visit(), one);
  const one = async () => {
    asked = [];
    const event = {
      type: "core",
      method: "GET",
      rawPath: "/students/",
      url: "https://site.test/students/",
      headers: { host: "site.test", ...headers },
      query: {},
      cookies: {},
      remoteAddress: "",
    };
    const front = await request(own, () => cacheInterceptor(event as never));
    const answer = { by: "cache", shown: "", asked };
    if ("statusCode" in front)
      answer.shown = await new Response(front.body as never).text();
    else {
      const meantime = between;
      between = null;
      await meantime?.();
      const found = await request(own, () =>
        next.get(key, { kind: "APP_PAGE" }),
      );
      answer.by = found ? "Next" : "drawn";
      const { html } = (found?.value ?? { html: now }) as { html: string };
      answer.shown = html;
      if (!found)
        await request(own, () => next.set(key, page(now), {} as never));
    }
    answer.asked = [...asked];
    await Promise.all(later);
    return answer;
  };
});
afterAll(() => {
  quiet.mockRestore();
  setSystemTime();
  names.forEach((k, i) => {
    if (before[i]) Object.defineProperty(all, k, before[i]);
    else delete all[k];
  });
});

const page = (text: string) =>
  ({
    kind: "APP_PAGE",
    html: text,
    rscData: Buffer.from(`rsc ${text}`),
    segmentData: new Map([["/_tree", Buffer.from(`tree ${text}`)]]),
    status: 200,
    headers: { "x-next-cache-tags": "_N_T_/students,frame,release" },
  }) as never;

/** A release, or someone's saved change, a second after whatever came before. */
async function change(text: string) {
  setSystemTime(Date.now() + 1000);
  now = text;
  const at = Date.now();
  await tags.writeTags([{ tag: "release", stale: at, expire: at }]);
  setSystemTime(at + 1000);
}
const from = async (where: typeof place) => {
  place = where;
  return ask();
};

/** Both places have the first page, and nothing else has happened. */
async function start() {
  for (const m of [files, rows, kept.here, kept.there]) m.clear();
  now = "one";
  for (const where of ["there", "here", "here"] as const) await from(where);
}

beforeEach(async () => {
  Object.assign(all, { incrementalCache: site(), tagCache: tags });
  setSystemTime(new Date("2026-12-28T00:00:00Z"));
  [bucketIs, tagsAreUp, meanwhile, place] = ["up", true, null, "here"];
  [between, stuck, writing] = [null, false, null];
  delete env.NEWEST_PAGE;
  headers = {};
  later = [];
  await start();
});

const count = (list: string[]) =>
  ["r2 get", "tags"].map((k) => list.filter((a) => a === k).length);

describe("a page that was drawn again somewhere else", () => {
  test("is answered without Next, and kept nearby", async () => {
    await change("two");
    expect(await from("there")).toMatchObject({ by: "drawn", shown: "two" });
    expect(await from("here")).toMatchObject({ by: "cache", shown: "two" });
    // the copy nearby is the new one now: nothing is waited for but the tags
    bucketIs = "down";
    expect(await from("here")).toMatchObject({ by: "cache", shown: "two" });
  });

  test.each([
    ["the page as data", { rsc: "1" }, "rsc two"],
    [
      "one part of it",
      { rsc: "1", "next-router-segment-prefetch": "/_tree" },
      "tree two",
    ],
  ])("so is %s", async (_, asks, shown) => {
    await change("two");
    await from("there");
    headers = asks;
    expect(await from("here")).toMatchObject({ by: "cache", shown });
  });
});

describe("an old page is never handed out", () => {
  test("two changes a few seconds apart", async () => {
    await change("two");
    await from("there");
    await change("three");
    // storage has a newer page than the copy here, but not the newest
    expect(await from("here")).toMatchObject({ by: "drawn", shown: "three" });
    expect(await from("there")).toMatchObject({ by: "cache", shown: "three" });
  });

  test("a change while the page is on its way shows on the next load", async () => {
    await change("two");
    await from("there");
    meanwhile = async () => {
      meanwhile = null;
      await change("three");
    };
    await from("here");
    expect(await from("here")).toMatchObject({ by: "drawn", shown: "three" });
  });

  test("a change between the look in front and Next's", async () => {
    await change("two");
    between = () => change("three");
    expect(await from("here")).toMatchObject({ by: "drawn", shown: "three" });
    expect(await from("here")).toMatchObject({ by: "cache", shown: "three" });
  });

  test.each(["down", "empty"] as const)("storage is %s", async (state) => {
    await change("two");
    await from("there");
    bucketIs = state;
    expect(await from("here")).toMatchObject({ by: "drawn", shown: "two" });
  });
});

// [reads from storage, questions to the Durable Objects]. The one read for a new copy is the adapter's refresh of it, which
// nobody waits for
test.each([
  ["a new copy nearby", [1, 2], [1, 2]],
  ["an old copy nearby, the page is ready", [1, 4], [1, 2]],
  ["no copy nearby, the page is ready", [1, 2], [1, 2]],
  ["an old copy nearby, the page has to be drawn", [1, 4], [1, 2]],
  ["no copy nearby, the page has to be drawn", [2, 4], [1, 2]],
])("%s: what a visit asks", async (kind, without, withIt) => {
  for (const [cache, expected] of [
    [plain, without],
    [site, withIt],
  ] as const) {
    all.incrementalCache = cache();
    if (!kind.startsWith("a new")) await change(`${kind} ${expected}`);
    if (kind.endsWith("ready")) await from("there");
    if (kind.startsWith("no")) kept.here.clear();
    const { by, shown, asked } = await from("here");
    expect(shown).toBe(now);
    expect(by === "drawn").toBe(kind.endsWith("drawn"));
    expect(count(asked)).toEqual(expected as number[]);
  }
});

// the adapter fetches the cache from the settings for every request
test("asking often never adds up", async () => {
  for (let i = 0; i < 50; i++) {
    all.incrementalCache = site();
    await change(`${i}`);
    await from("there");
    all.incrementalCache = site();
    expect(count((await from("here")).asked)).toEqual([1, 2]);
  }
});

describe("someone else finishes the page between the look in front and Next's", () => {
  test("here: theirs is used", async () => {
    await change("two");
    between = () => from("here");
    expect(await from("here")).toMatchObject({ by: "Next", shown: "two" });
  });

  test("here, and it is still being stored: theirs is used, by everyone", async () => {
    await change("two");
    let stored = () => {};
    writing = new Promise((done) => {
      stored = done;
    });
    let first: ReturnType<typeof ask> | undefined;
    between = async () => {
      first = from("here");
      while (!asked.includes("r2 put"))
        await new Promise((go) => setTimeout(go));
    };
    expect(await from("here")).toMatchObject({ by: "Next", shown: "two" });
    // each answer refreshes the copy nearby from storage, which still has the old page
    for (let i = 0; i < 3; i++)
      expect(await from("here")).toMatchObject({ by: "cache", shown: "two" });
    expect(asked).not.toContain("r2 put");
    stored();
    expect(await first).toMatchObject({ by: "drawn", shown: "two" });
    expect(await from("there")).toMatchObject({ by: "cache", shown: "two" });
  });

  test("somewhere else: it is drawn once more, and right", async () => {
    await change("two");
    between = async () => {
      await from("there");
      place = "here";
    };
    expect(await from("here")).toMatchObject({ by: "drawn", shown: "two" });
    expect(await from("there")).toMatchObject({ by: "cache", shown: "two" });
  });
});

test("another page the same visit needs is still read from storage", async () => {
  await change("two");
  await visits.run(visit(), () => site().set("/other", { type: "redirect" }));
  kept.here.clear();
  let other: unknown;
  between = async () => {
    other = await site().get("/other");
  };
  expect(await from("here")).toMatchObject({ by: "drawn", shown: "two" });
  expect(other).toMatchObject({ value: { type: "redirect" } });
});

describe("as it was without this", () => {
  /** What visits get without it, and with it. */
  async function both(visitsNow: () => Promise<unknown>) {
    const answers = [];
    for (const cache of [plain, site]) {
      all.incrementalCache = cache();
      await start();
      await change("two");
      await from("there");
      answers.push(await visitsNow());
    }
    return answers;
  }
  const told = async () => {
    const { by, shown, asked } = await from("here");
    return { by, shown, asked: count(asked) };
  };

  test("no answer about the tags: the same page, and nothing is waited for longer", async () => {
    const [without, withIt] = await both(async () => {
      tagsAreUp = false;
      const answer = await told();
      tagsAreUp = true;
      return answer;
    });
    expect(withIt).toEqual(without);
    expect(withIt).toMatchObject({ asked: [1, 4] });
  });

  test("turned off with NEWEST_PAGE", async () => {
    env.NEWEST_PAGE = "off";
    const [without, withIt] = await both(told);
    expect(withIt).toEqual(without);
    expect(withIt).toEqual({ by: "Next", shown: "two", asked: [1, 4] });
  });

  test("something in it breaks, on every visit", async () => {
    Object.defineProperty(env, "NEWEST_PAGE", {
      get() {
        throw new Error("broken");
      },
      configurable: true,
    });
    // twice, so the page is also kept and not drawn for everyone
    const [without, withIt] = await both(async () => [
      await told(),
      await told(),
    ]);
    expect(withIt).toEqual(without);
    expect(withIt).toMatchObject([{ by: "Next" }, { by: "cache" }]);
  });

  test("the question about the tags throws, on every visit", async () => {
    const [without, withIt] = await both(async () => {
      const broken = spyOn(tags, "hasBeenRevalidated");
      broken.mockRejectedValue(new Error("broken"));
      const answer = [await told(), await told()];
      broken.mockRestore();
      return answer;
    });
    expect(withIt).toEqual(without);
    expect(withIt).toMatchObject([{ shown: "two" }, { shown: "two" }]);
  });

  test("the old copy can't be thrown away", async () => {
    await change("two");
    stuck = true;
    // drawn each time, as before: never the old page
    for (const cache of [plain, site]) {
      all.incrementalCache = cache();
      expect((await from("here")).shown).toBe("two");
    }
  });
});
