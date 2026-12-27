import { beforeEach, expect, mock, test } from "bun:test";
import { AsyncLocalStorage } from "node:async_hooks";

// Next's own unstable_cache and the adapter's own cache, set up as the Worker sets them up (open-next.config.ts), over a
// bucket that writes down what it is asked.
let asked: string[] = [];
const files = new Map<string, string>();
const typeOf = (key: string) => key.slice(key.lastIndexOf("."));
const bucket = {
  get: async (key: string) => {
    asked.push(`get ${typeOf(key)}`);
    const text = files.get(key);
    return text && { json: async () => JSON.parse(text), uploaded: new Date() };
  },
  put: async (key: string, text: string) => {
    asked.push(`put ${typeOf(key)}`);
    files.set(key, text);
  },
};
// the copy near the visitor, always empty so that every question reaches the bucket
const near = {
  match: async (url: string) => void asked.push(`near ${typeOf(url)}`),
  put: async () => {},
};
mock.module("server-only", () => ({}));
Object.assign(globalThis, {
  AsyncLocalStorage,
  __openNextAls: new AsyncLocalStorage(),
  nextVersion: "16.5.3",
  openNextConfig: {},
  tagCache: { mode: "nextMode", hasBeenRevalidated: async () => false },
  caches: { open: async () => near },
  [Symbol.for("__cloudflare-context__")]: {
    env: { NEXT_INC_CACHE_R2_BUCKET: bucket },
    ctx: { waitUntil() {} },
  },
});

const { default: config } = await import("../../open-next.config");
const { NAME } = await import(
  "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache"
);
const { default: Handler } = await import("@opennextjs/aws/adapters/cache.js");
const { IncrementalCache } = await import(
  "next/dist/server/lib/incremental-cache"
);
const { workAsyncStorage } = await import(
  "next/dist/server/app-render/work-async-storage.external"
);
const { workUnitAsyncStorage } = await import(
  "next/dist/server/app-render/work-unit-async-storage.external"
);
const { drawnFrom, FRAME, ownerTag, PROFILES } = await import("./release");

const { incrementalCache } = config.default.override!;
if (typeof incrementalCache !== "function") throw new Error("no page cache");
const pages = await incrementalCache();
Object.assign(globalThis, { incrementalCache: pages });

beforeEach(() => {
  asked = [];
  files.clear();
});

/** Draws a page that does this, and gives what it returned and the tags the page ended up with. */
async function drawing<T>(page: () => Promise<T>) {
  const work = {
    route: "/u/[id]",
    nextFetchId: 1,
    pendingRevalidates: {} as Record<string, Promise<unknown>>,
    incrementalCache: new IncrementalCache({
      dev: false,
      minimalMode: false,
      requestHeaders: {},
      // without an id every draw would pass for one that was asked for by name, and Next wouldn't look anything up
      previewProps: { previewModeId: "preview" },
      prerenderManifest: { routes: {}, dynamicRoutes: {}, notFoundRoutes: [] },
      CurCacheHandler: Handler,
    } as never),
  };
  const unit = { type: "prerender-legacy", phase: "render", tags: null };
  const gave = await workAsyncStorage.run(work as never, () =>
    workUnitAsyncStorage.run(unit as never, page),
  );
  await Promise.all(Object.values(work.pendingRevalidates));
  return { gave, tags: unit.tags as string[] | null };
}

test("a page gets its marks without a file being read or written for them", async () => {
  const marks = [FRAME, PROFILES, ownerTag("someone")];
  // twice: a mark that was stored the first time would be looked up the second
  for (let i = 0; i < 2; i++)
    expect(await drawing(() => Promise.all(marks.map(drawnFrom)))).toEqual({
      gave: marks,
      tags: marks,
    });
  expect(asked).toEqual([]);
});

test("drawn pages are kept in the bucket and come back", async () => {
  const page = { type: "app", html: "<p>Hi</p>", rsc: "hi" } as const;
  await pages.set("/u/someone", page, "cache");
  // Next names the kind, the adapter's shortcut for finished pages doesn't
  expect((await pages.get("/u/someone", "cache"))?.value).toEqual(page);
  expect((await pages.get("/u/someone"))?.value).toEqual(page);
  expect(asked.filter((a) => !a.startsWith("near"))).toEqual([
    "put .cache",
    "get .cache",
    "get .cache",
  ]);
});

test("a deploy still knows where to upload the pages it drew", () => {
  expect(pages.name).toBe(NAME);
});
