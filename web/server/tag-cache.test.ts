// The adapter's own tag cache, as open-next.config.ts sets it up, against Durable Objects that count who asks.
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
} from "bun:test";
import doShardedTagCache from "@opennextjs/cloudflare/overrides/tag-cache/do-sharded-tag-cache";
import config from "../open-next.config";
import type { ownTagsOnly } from "./tag-cache";

type TagCache = ReturnType<typeof ownTagsOnly>;
type Row = { revalidatedAt: number; stale: number; expire: number | null };

/** the site's, and the same one without ownTagsOnly and askedNearTheWorker */
const site = (config.default.override.tagCache as () => TagCache)();
const plain = doShardedTagCache({
  baseShardSize: 2,
  shardReplication: {
    numberOfSoftReplicas: 1,
    numberOfHardReplicas: 1,
    regionalReplication: { defaultRegion: "apac" },
  },
});

let reads = 0;
/** the parts of the world whose Durable Objects were read */
let asked = new Set<string>();
const regionOf = (name: string) => name.split(";region-")[1];
let stored = new Map<string, Map<string, Row>>();
const durableObjects = {
  idFromName: (name: string) => name,
  get: (name: string) => ({
    async getTagData(tags: string[]) {
      reads++;
      asked.add(regionOf(name));
      const rows = stored.get(name);
      return Object.fromEntries(
        tags.flatMap((t) => (rows?.has(t) ? [[t, rows.get(t)]] : [])),
      );
    },
    async writeTags(tags: { tag: string; stale: number; expire?: number }[]) {
      const rows = stored.get(name) ?? new Map<string, Row>();
      for (const { tag, stale, expire } of tags)
        rows.set(tag, { revalidatedAt: stale, stale, expire: expire ?? null });
      stored.set(name, rows);
    },
  }),
};

// what the adapter finds around it on Cloudflare
const around = globalThis as unknown as Record<string | symbol, unknown>;
const CLOUDFLARE = Symbol.for("__cloudflare-context__");
let request = new Map();
const IN_ASIA = { continent: "AS" };
/** where the visitor is, and the data centre that answers them; nothing for a request from inside */
const from = (cf?: { continent: string; colo?: string }) =>
  Object.assign(around[CLOUDFLARE] as object, { cf });
beforeAll(() => {
  around[CLOUDFLARE] = {
    env: { NEXT_TAG_CACHE_DO_SHARDED: durableObjects },
    ctx: { waitUntil() {} },
    cf: IN_ASIA,
  };
  around.openNextConfig = { dangerous: {} };
  around.__openNextAls = {
    getStore: () => ({ requestCache: { getOrCreate: () => request } }),
  };
});
afterAll(() => {
  for (const k of [CLOUDFLARE, "openNextConfig", "__openNextAls"])
    delete around[k];
});
beforeEach(() => {
  stored = new Map();
  from(IN_ASIA);
});

/** The tags as Next writes them on the page: its own for the address, then ours. */
const PROFILE = [
  "_N_T_/layout",
  "_N_T_/u/layout",
  "_N_T_/u/[id]/layout",
  "_N_T_/u/[id]/page",
  "_N_T_/u/alice",
  "frame",
  "profiles",
  "owner:alice",
];
const BOARD = [
  "_N_T_/layout",
  "_N_T_/page",
  "_N_T_/",
  "_N_T_/index",
  "frame",
  "release",
];

const DRAWN = Date.now() - 60_000;
/** One visit to a page in the cache: what the adapter asks before it serves it, and the Durable Objects that had to answer. */
async function visit(cache: TagCache, tags: string[]) {
  request = new Map();
  reads = 0;
  asked = new Set();
  const outOfDate = await cache.hasBeenRevalidated(tags, DRAWN);
  const stale = !outOfDate && (await cache.isStale?.(tags, DRAWN));
  return { outOfDate, stale, reads };
}
/** revalidateTag(tag, { expire: 0 }), as the adapter hands it on */
const now = (tag: string) => ({ tag, stale: Date.now(), expire: Date.now() });

describe("the tags a page asks about", () => {
  test("a visit waits for two Durable Objects, not four", async () => {
    const fresh = { outOfDate: false, stale: false };
    for (const page of [PROFILE, BOARD]) {
      expect(await visit(plain, page)).toEqual({ ...fresh, reads: 4 });
      expect(await visit(site, page)).toEqual({ ...fresh, reads: 2 });
    }
  });

  test("with none of ours there is nothing to ask", async () => {
    const theirs = BOARD.filter((t) => t.startsWith("_N_T_/"));
    expect(await visit(site, theirs)).toEqual({
      outOfDate: false,
      stale: false,
      reads: 0,
    });
    expect(await site.getLastRevalidated(theirs)).toBe(0);
    expect(reads).toBe(0);
  });

  // seen by the plain one too: the tags are kept where they were, so either version can follow the other
  test.each([
    ["release", false, true],
    ["frame", true, true],
    ["profiles", true, false],
    ["owner:alice", true, false],
    ["owner:bob", false, false],
  ])("%s is seen at once by the pages that show it", async (tag, profile, board) => {
    for (const [writer, reader] of [
      [site, site],
      [site, plain],
      [plain, site],
    ] as const) {
      stored = new Map();
      await writer.writeTags([now(tag)]);
      expect((await visit(reader, PROFILE)).outOfDate).toBe(profile);
      expect((await visit(reader, BOARD)).outOfDate).toBe(board);
    }
  });

  test("revalidatePath is told it does nothing, and ours are saved all the same", async () => {
    await expect(
      site.writeTags([now("_N_T_/u/alice"), now("owner:alice")]),
    ).rejects.toThrow("use revalidateTag");
    expect((await visit(site, PROFILE)).outOfDate).toBe(true);
  });

  test("the build still knows it by its name", () => {
    expect([site.name, site.mode]).toEqual([plain.name, plain.mode]);
  });
});

describe("the copy of the tags that is asked", () => {
  test.each([
    "MRS",
    "CDG",
  ])("a visitor in Asia answered from %s waits for Europe's", async (colo) => {
    from({ continent: "AS", colo });
    await visit(plain, PROFILE);
    expect([...asked]).toEqual(["apac"]);
    expect((await visit(site, PROFILE)).reads).toBe(2);
    expect([...asked]).toEqual(["weur"]);
  });

  test.each([
    [{ continent: "AS", colo: "SIN" }, "apac"],
    [{ continent: "AS", colo: "BOM" }, "apac"],
    [{ continent: "AS", colo: "XXX" }, "apac"],
    [{ continent: "NA", colo: "XXX" }, "enam"],
    [undefined, "apac"],
  ])("%j still asks %s", async (cf, region) => {
    from(cf);
    for (const cache of [plain, site]) {
      await visit(cache, PROFILE);
      expect([...asked]).toEqual([region]);
    }
  });

  test("a save reaches all six, so Europe's knows it at once", async () => {
    for (const colo of ["BOM", "MRS"]) {
      stored = new Map();
      from({ continent: "AS", colo });
      await site.writeTags([now("owner:alice")]);
      expect([...stored.keys()].map(regionOf).sort()).toEqual([
        "afr",
        "apac",
        "enam",
        "oc",
        "sam",
        "weur",
      ]);
      from({ continent: "AS", colo: "MRS" });
      expect((await visit(site, PROFILE)).outOfDate).toBe(true);
      expect([...asked]).toEqual(["weur"]);
    }
  });
});
