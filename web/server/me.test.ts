// The settings endpoint on the real migrations: what it answers, and how many trips to the database it waits for.
import { Database, type SQLQueryBindings } from "bun:sqlite";
import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { onRequestGet, onRequestPatch } from "../functions/api/me";
import { type Ctx, type Env, sessionCookies } from "./core";

const SITE = "https://buildersof.example";
const MIGRATIONS = join(import.meta.dir, "../migrations");

/**
 * Enough of D1 over SQLite for this endpoint. `trips` is how many it waited for one after another: calls made at the same
 * time count once, and so does a batch.
 */
function d1() {
  const db = new Database(":memory:");
  for (const f of readdirSync(MIGRATIONS).sort())
    db.run(readFileSync(join(MIGRATIONS, f), "utf8"));
  const seen = { trips: 0 };
  const trip = async <T>(work: () => T) => {
    const before = seen.trips;
    await Bun.sleep(1);
    const out = work();
    seen.trips = Math.max(seen.trips, before + 1);
    return out;
  };
  const prepare = (sql: string) => ({
    bind: (...v: SQLQueryBindings[]) => ({
      first: () => trip(() => db.query(sql).get(...v)),
      run: () => trip(() => db.query(sql).run(...v)),
      all: () => db.query(sql).all(...v),
    }),
  });
  const batch = (all: { all: () => unknown[] }[]) =>
    trip(() => all.map((s) => ({ results: s.all() })));
  return { db, seen, DB: { prepare, batch } as unknown as D1Database };
}

/** One claimed person, signed in. */
async function owner() {
  const { db, seen, DB } = d1();
  const env = {
    DB,
    GITHUB_CLIENT_ID: "id",
    GITHUB_CLIENT_SECRET: "secret",
    SESSION_KEY: "k".repeat(32),
    GITHUB_API: "https://github.example",
  } as Env;
  db.run(
    "INSERT INTO claims (github_id, person_id, login, claimed_at, consent_version, adult_confirmed_at, dept, updated_at, number, email) VALUES ('G1', 'alice', 'alice-gh', '2026-12-01', 'c', '2026-12-01', 'CSE', '2026-12-01', 4, 'private@example.com')",
  );
  const [session] = await sessionCookies(env, new Request(SITE), {
    github_id: "G1",
    person_id: "alice",
    v: 1,
  });
  /** what happened, in order: how many trips had been made when the pages were redrawn */
  const redrawn: { tags: string[]; after: number }[] = [];
  const ask = async (patch?: unknown, headers: Record<string, string> = {}) => {
    seen.trips = 0;
    const request = new Request(`${SITE}/api/me`, {
      method: patch === undefined ? "GET" : "PATCH",
      headers: {
        cookie: session!.split(";")[0]!,
        origin: SITE,
        "content-type": "application/json",
        ...headers,
      },
      body: patch === undefined ? undefined : JSON.stringify(patch),
    });
    const redraw = async (tags: string[]) => {
      redrawn.push({ tags, after: seen.trips });
    };
    const ctx = { request, env, redraw } as unknown as Ctx;
    const res = await (patch === undefined ? onRequestGet : onRequestPatch)(
      ctx,
    );
    return {
      status: res.status,
      trips: seen.trips,
      me: await res.json(),
      cleared: res.headers.getSetCookie().map((c) => c.split(";")[0]),
    };
  };
  return { db, ask, redrawn, cookie: session!.split(";")[0]! };
}

const ALICE = {
  personId: "alice",
  login: "alice-gh",
  number: 4,
  claimedAt: "2026-12-01",
  classOf: null,
  dept: "CSE",
  linkedin: null,
  pins: [],
  leetcode: null,
  leetcodeVerifiedAt: null,
  privateVerifiedAt: null,
  instant: "waiting",
  challenge: null,
};

/** An open LeetCode code and an instant-join answer, as rows of theirs that a 401 must not show. */
const besideRows = (db: Database) => {
  db.run(
    "INSERT INTO lc_challenges VALUES ('G1', 'alice_lc', 'C0DE', 9999999999, 1)",
  );
  db.run(
    `INSERT INTO instant (github_id, at, data) VALUES ('G1', 'now', '{"rank":7}')`,
  );
};

const realFetch = globalThis.fetch;
let dice: ReturnType<typeof spyOn>;
beforeEach(() => {
  // one write in twenty also sweeps old rate rows (core.ts): not in these counts
  dice = spyOn(Math, "random").mockReturnValue(0.5);
});
afterEach(() => {
  dice.mockRestore();
  globalThis.fetch = realFetch;
});

describe("trips to the database, one after another", () => {
  test("opening settings waits for one", async () => {
    const { ask } = await owner();
    expect((await ask()).trips).toBe(1);
  });
  test("saving waits for one, and so does having nothing to save", async () => {
    const { ask } = await owner();
    expect((await ask({ dept: "IT" })).trips).toBe(1);
    expect((await ask({})).trips).toBe(1);
  });
});

describe("what it answers", () => {
  test("the settings, with an open LeetCode code and what instant-join found", async () => {
    const { db, ask } = await owner();
    expect(await ask()).toMatchObject({ status: 200, me: ALICE });
    const soon = Math.floor(Date.now() / 1000) + 600;
    db.run(
      "INSERT INTO lc_challenges VALUES ('G1', 'alice_lc', 'C0DE', ?, 1)",
      [soon],
    );
    db.run(
      `INSERT INTO instant (github_id, at, data) VALUES ('G1', 'now', '{"rank":7}')`,
    );
    // someone else's rows stay theirs
    db.run(
      "INSERT INTO instant (github_id, at, data) VALUES ('G2', 'now', NULL)",
    );
    const { me } = await ask();
    expect(me).toEqual({
      ...ALICE,
      instant: { rank: 7 },
      challenge: {
        handle: "alice_lc",
        code: "C0DE",
        expiresAt: soon,
        queued: true,
      },
    });
  });

  test("a save answers with what is kept now, after the pages are redrawn", async () => {
    const { db, ask, redrawn } = await owner();
    const patch = { classOf: 2028, dept: null, linkedin: "" };
    const { status, me } = await ask(patch);
    expect(status).toBe(200);
    expect(me).toEqual({ ...ALICE, classOf: 2028, dept: null });
    expect((await ask()).me).toEqual(me);
    // written by then, and not yet answered
    expect(redrawn).toEqual([{ tags: ["owner:alice", "release"], after: 1 }]);
    expect(
      db.query("SELECT updated_at > '2026-12-01' AS moved FROM claims").get(),
    ).toEqual({ moved: 1 });
  });

  test("picked projects are kept with their cards", async () => {
    const { db, ask, redrawn } = await owner();
    globalThis.fetch = (async () =>
      Response.json([
        {
          name: "Two",
          description: "b",
          stargazers_count: 3,
          language: "Go",
          homepage: "two.vercel.app",
        },
      ])) as unknown as typeof fetch;
    const { me } = await ask({ pins: ["two", "one"] });
    expect(me).toEqual({ ...ALICE, pins: ["two", "one"] });
    const cards = () =>
      db
        .query<{ pin_cards: string | null }, []>("SELECT pin_cards FROM claims")
        .get()!.pin_cards;
    expect(JSON.parse(cards()!)).toEqual([
      {
        name: "Two",
        description: "b",
        stars: 3,
        lang: "Go",
        homepage: "https://two.vercel.app/",
      },
    ]);
    expect(redrawn.map((r) => r.tags)).toEqual([["owner:alice", "release"]]);
    // back to the site's own choice
    expect((await ask({ pins: [] })).me).toEqual(ALICE);
    expect(cards()).toBeNull();
  });

  test("an empty patch changes nothing and redraws nothing", async () => {
    const { db, ask, redrawn } = await owner();
    expect(await ask({})).toMatchObject({ status: 200, me: ALICE });
    expect(redrawn).toEqual([]);
    expect(db.query("SELECT updated_at FROM claims").get()).toEqual({
      updated_at: "2026-12-01",
    });
  });

  test("the checks come in the same order: origin, session, rate, what was sent", async () => {
    const { db, ask, redrawn } = await owner();
    const bad = { dept: "Astrology" };
    const elsewhere = { origin: "https://evil.example" };
    const nobody = { cookie: "s=x.y" };
    const said = async (...a: Parameters<typeof ask>) => {
      const { status, trips } = await ask(...a);
      return { status, trips };
    };
    expect(await said(bad, { ...elsewhere, ...nobody })).toEqual({
      status: 403,
      trips: 0,
    });
    expect(await said(bad, nobody)).toEqual({ status: 401, trips: 0 });
    expect(await said(bad)).toEqual({ status: 400, trips: 1 });
    db.run("UPDATE rate SET count = 60");
    expect(await said(bad)).toEqual({ status: 429, trips: 1 });
    expect(redrawn).toEqual([]);
  });

  test("someone who has unclaimed is signed out", async () => {
    const { db, ask } = await owner();
    db.run("DELETE FROM claims");
    expect(await ask()).toMatchObject({ status: 401, trips: 1 });
    expect(await ask({ dept: "IT" })).toMatchObject({ status: 401, trips: 1 });
  });

  test("a session ended elsewhere gets a 401, its cookies cleared, and nothing of what was read", async () => {
    const { db, ask, cookie } = await owner();
    besideRows(db);
    db.run("UPDATE claims SET v = 2");
    expect(await ask(undefined, { cookie: `${cookie}; bt_in=alice` })).toEqual({
      status: 401,
      trips: 1,
      me: { error: "signed-out" },
      cleared: ["s=", "bt_in="],
    });
  });

  test("a cookie we didn't sign gets a 401 without asking the database", async () => {
    const { ask, cookie } = await owner();
    // the real payload under another key's signature
    const [other] = await sessionCookies(
      { SESSION_KEY: "x".repeat(32) } as Env,
      new Request(SITE),
      { github_id: "G1", person_id: "alice", v: 1 },
    );
    const forged = `${cookie.split(".")[0]}.${other!.split(";")[0]!.split(".")[1]}`;
    for (const patch of [undefined, { dept: "IT" }])
      expect(await ask(patch, { cookie: forged })).toMatchObject({
        status: 401,
        trips: 0,
      });
  });
});

test("unclaiming in another tab during a save is an error, not a crash", async () => {
  const { db, ask, redrawn } = await owner();
  besideRows(db);
  // gone between the session check and the write
  db.run(
    "CREATE TRIGGER gone AFTER INSERT ON rate BEGIN DELETE FROM claims; END",
  );
  expect(await ask({ dept: "IT" })).toEqual({
    status: 401,
    trips: 1,
    me: {
      error: "signed-out",
      message: "Sign in again to change your settings.",
    },
    cleared: [],
  });
  expect(redrawn).toEqual([]);
});
