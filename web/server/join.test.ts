// Joining on the real migrations: what is saved when a write fails, what it answers, and how many trips it waits for.
import { Database, type SQLQueryBindings } from "bun:sqlite";
import { afterEach, beforeEach, expect, spyOn, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { onRequestPost } from "../functions/api/join";
import { type ClaimIndex, type Ctx, type Env, sign } from "./core";

const SITE = "https://buildersof.example";
const MIGRATIONS = join(import.meta.dir, "../migrations");
const KEY = "k".repeat(32);

/**
 * Enough of D1 and R2 for this endpoint. `trips` is how many it waited for one after another: calls made at the same time
 * count once, and so does a batch, which is one transaction as on D1.
 */
function site() {
  const db = new Database(":memory:");
  for (const f of readdirSync(MIGRATIONS).sort())
    db.run(readFileSync(join(MIGRATIONS, f), "utf8"));
  const seen = { trips: 0 };
  const trip = async <T>(work: () => T) => {
    const before = seen.trips;
    await Bun.sleep(2);
    seen.trips = Math.max(seen.trips, before + 1);
    return work();
  };
  const prepare = (sql: string) => ({
    bind: (...v: SQLQueryBindings[]) => ({
      first: () => trip(() => db.query(sql).get(...v)),
      run: () => trip(() => ({ meta: db.query(sql).run(...v) })),
      all: () => db.query(sql).all(...v),
    }),
  });
  const batch = (all: { all: () => unknown[] }[]) =>
    trip(() => db.transaction(() => all.map((s) => ({ results: s.all() })))());
  const index: ClaimIndex = {
    byNode: { G_listed: "listed" },
    people: { listed: {} as never },
  };
  const env = {
    DB: { prepare, batch } as unknown as D1Database,
    DATA: {
      get: () => trip(() => ({ json: async () => index })),
    } as unknown as R2Bucket,
    GITHUB_CLIENT_ID: "id",
    GITHUB_CLIENT_SECRET: "secret",
    SESSION_KEY: KEY,
  } as Env;

  const FORM = {
    college: "Techno India University",
    tiu: true,
    adult: true,
    classOf: 2028,
    dept: "CSE",
  };
  const redrawn: string[][] = [];
  const press = async (
    who = { g: "G_new", login: "newdev" },
    form: Record<string, unknown> = {},
  ) => {
    seen.trips = 0;
    const request = new Request(`${SITE}/api/join`, {
      method: "POST",
      headers: {
        cookie: `j=${await sign(KEY, "join", who, 60)}`,
        origin: SITE,
        "content-type": "application/json",
      },
      body: JSON.stringify({ ...FORM, ...form }),
    });
    const redraw = async (tags: string[]) => {
      redrawn.push(tags);
    };
    const res = await onRequestPost({ request, env, redraw } as unknown as Ctx);
    return {
      status: res.status,
      trips: seen.trips,
      cookies: res.headers.getSetCookie().map((c) => c.split("=")[0]),
      said: (await res.json()) as Record<string, unknown>,
    };
  };
  const claims = () =>
    db.query("SELECT github_id, person_id, class_of, number FROM claims").all();
  const joins = () =>
    db.query("SELECT github_id, class_of, status FROM join_requests").all();
  return { db, index, press, claims, joins, redrawn };
}

const CLAIM = {
  github_id: "G_new",
  person_id: "newdev",
  class_of: 2028,
  number: 1,
};
const JOINED = { github_id: "G_new", class_of: 2028, status: "joined" };

let dice: ReturnType<typeof spyOn>;
beforeEach(() => {
  // one write in twenty also sweeps old rate rows (core.ts): not in these counts
  dice = spyOn(Math, "random").mockReturnValue(0.5);
});
afterEach(() => {
  dice.mockRestore();
});

test("joining waits for two trips, one after another", async () => {
  const { press, claims, joins, redrawn } = site();
  expect(await press()).toEqual({
    status: 200,
    trips: 2,
    cookies: ["j", "s", "bt_in"],
    said: { ok: true, personId: "newdev" },
  });
  expect(claims()).toEqual([CLAIM]);
  expect(joins()).toEqual([JOINED]);
  expect(redrawn).toEqual([["owner:newdev", "release"]]);
});

test("when the join request can't be saved, trying again puts them on the board", async () => {
  const { db, press, claims, joins } = site();
  db.run(
    "CREATE TRIGGER lost BEFORE INSERT ON join_requests BEGIN SELECT RAISE(ABORT, 'lost'); END",
  );
  await expect(press()).rejects.toThrow("lost");
  db.run("DROP TRIGGER lost");
  expect((await press()).status).toBe(200);
  expect(claims()).toEqual([CLAIM]);
  expect(joins()).toEqual([JOINED]);
});

test("pressing again in an old tab changes nothing, before and after they are published", async () => {
  const { index, press, claims, joins } = site();
  await press();
  const again = { status: 200, said: { ok: true, personId: "newdev" } };
  expect(await press(undefined, { classOf: 2027 })).toMatchObject(again);
  expect(joins()).toEqual([JOINED]);
  // the next release lists them; "joined" is still what keeps them there
  index.byNode.G_new = "newdev";
  index.people.newdev = {} as never;
  expect(await press()).toMatchObject(again);
  expect(claims()).toEqual([CLAIM]);
  expect(joins()).toEqual([JOINED]);
});

test("two tabs at once make one claim and one join request", async () => {
  const { press, claims, joins } = site();
  const both = await Promise.all([press(), press()]);
  expect(both.map((r) => r.status)).toEqual([200, 200]);
  expect(claims()).toEqual([CLAIM]);
  expect(joins()).toEqual([JOINED]);
});

test("a listed student's old request goes when they claim", async () => {
  const { db, press, joins } = site();
  db.run(
    "INSERT INTO join_requests (github_id, login, created_at) VALUES ('G_listed', 'listed', 'then'), ('G_other', 'other', 'then')",
  );
  const listed = { g: "G_listed", login: "listed" };
  expect(await press(listed)).toMatchObject({
    status: 200,
    said: { personId: "listed" },
  });
  expect(joins()).toEqual([
    { github_id: "G_other", class_of: null, status: "pending" },
  ]);
});

test("a taken profile is refused and saves nothing", async () => {
  const { press, claims, joins, redrawn } = site();
  // on the board under another account
  expect(await press({ g: "G_x", login: "listed" })).toMatchObject({
    status: 409,
    said: { error: "taken", message: expect.stringContaining("@listed") },
  });
  // claimed by another account, and not on the board yet
  await press();
  expect(await press({ g: "G_x", login: "NewDev" })).toMatchObject({
    status: 409,
    cookies: [],
    said: {
      error: "taken",
      message: "Someone has already claimed this profile.",
    },
  });
  expect(claims()).toEqual([CLAIM]);
  expect(joins()).toEqual([JOINED]);
  expect(redrawn).toHaveLength(1);
});

test("the checks come in the same order: rate, profile, form", async () => {
  const { db, press, claims } = site();
  const taken = { g: "G_x", login: "listed" };
  const bad = { adult: false };
  expect((await press(taken, bad)).status).toBe(409);
  expect((await press(undefined, bad)).status).toBe(400);
  db.run("UPDATE rate SET count = 20");
  expect((await press(taken, bad)).status).toBe(429);
  expect(claims()).toEqual([]);
});
