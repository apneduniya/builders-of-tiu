// What an owner can take away or link while something else fails, on the real migrations.
import { Database, type SQLQueryBindings } from "bun:sqlite";
import { afterEach, beforeEach, expect, spyOn, test } from "bun:test";
import { generateKeyPairSync } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { onRequestDelete as remove } from "../functions/api/me/app";
import { onRequestPost as verify } from "../functions/api/me/leetcode/verify";
import { onRequestPost as unclaim } from "../functions/api/me/unclaim";
import { createClaim } from "./claim";
import { type Ctx, currentClaim, type Env, sessionCookies } from "./core";

const SITE = "https://buildersof.example";
const MIGRATIONS = join(import.meta.dir, "../migrations");
const PEM = generateKeyPairSync("rsa", {
  modulusLength: 2048,
}).privateKey.export({ type: "pkcs8", format: "pem" }) as string;

const realFetch = globalThis.fetch;
let logged: ReturnType<typeof spyOn>;
beforeEach(() => {
  logged = spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  globalThis.fetch = realFetch;
  logged.mockRestore();
});

/** One owner with the app installed. GitHub gives these answers, the last one from then on. */
async function owner(...answers: (() => Response)[]) {
  const db = new Database(":memory:");
  for (const f of readdirSync(MIGRATIONS).sort())
    db.run(readFileSync(join(MIGRATIONS, f), "utf8"));
  db.run(
    "INSERT INTO claims (github_id, person_id, login, claimed_at, consent_version, adult_confirmed_at, updated_at, app_installation_id) VALUES ('G1', 'asha', 'asha', '', 'c', '', '', 77)",
  );
  const prepare = (sql: string) => ({
    bind: (...v: SQLQueryBindings[]) => ({
      first: async () => db.query(sql).get(...v),
      run: async () => db.query(sql).run(...v),
      all: async () => ({ results: db.query(sql).all(...v) }),
      now: () => ({ results: db.query(sql).all(...v) }),
    }),
  });
  const env = {
    DB: {
      prepare,
      batch: async (all: { now: () => unknown }[]) => all.map((s) => s.now()),
    },
    DATA: {
      get: async () => null,
      list: async () => ({ objects: [] }),
      delete: async () => {},
    },
    GITHUB_CLIENT_ID: "id",
    GITHUB_CLIENT_SECRET: "secret",
    GITHUB_API: "https://github.example",
    GITHUB_APP_ID: "1",
    GITHUB_APP_PRIVATE_KEY: PEM,
    SESSION_KEY: "k".repeat(32),
  } as unknown as Env;
  const [session] = await sessionCookies(env, new Request(SITE), {
    github_id: "G1",
    person_id: "asha",
    v: 1,
  });
  let asked = 0;
  globalThis.fetch = (async () =>
    answers[
      Math.min(asked++, answers.length - 1)
    ]!()) as unknown as typeof fetch;
  const ask = async (handler: (ctx: Ctx) => Promise<Response>) => {
    const res = await handler({
      request: new Request(`${SITE}/api`, {
        method: "POST",
        headers: { cookie: session!.split(";")[0]!, origin: SITE },
      }),
      env,
      redraw: async () => {},
      waitUntil: () => {},
    } as unknown as Ctx);
    return { status: res.status, said: await res.json() };
  };
  const kept = () =>
    db
      .query<{ id: number | null }, []>(
        "SELECT app_installation_id AS id FROM claims",
      )
      .get();
  return { ask, kept, db, env, session: session!, asked: () => asked };
}
const says = (status: number) => () => new Response(null, { status });
const down = () => {
  throw new Error("no connection");
};

for (const [what, answer] of [
  ["an error", says(500)],
  ["no answer", down],
] as const) {
  test(`Remove with ${what} from GitHub says so, and can be tried again`, async () => {
    const { ask, kept, asked } = await owner(answer);
    expect((await ask(remove)).status).toBe(502);
    expect([kept(), asked()]).toEqual([{ id: 77 }, 2]);
    expect(logged).toHaveBeenCalledTimes(1);
  });
  test(`Unclaim with ${what} from GitHub goes on, and says the app is left`, async () => {
    const { ask, kept } = await owner(answer);
    expect(await ask(unclaim)).toEqual({
      status: 200,
      said: { ok: true, appLeft: true },
    });
    expect(kept()).toBeNull();
  });
}

test("one slip is tried again, and an app already gone is gone", async () => {
  const slip = await owner(says(502), says(204));
  expect((await slip.ask(remove)).status).toBe(200);
  expect(slip.kept()).toEqual({ id: null });
  const gone = await owner(says(404));
  expect(await gone.ask(unclaim)).toEqual({
    status: 200,
    said: { ok: true, appLeft: false },
  });
});

test("a session from before they unclaimed doesn't fit the claim they make later", async () => {
  const { env, db } = await owner(says(204));
  const claim = async () =>
    (await createClaim(
      env,
      { g: "G2", login: "riya", email: null },
      { id: "riya", listed: true },
      { classOf: null, dept: null },
    ))!;
  const open = async (row: Awaited<ReturnType<typeof claim>>) => {
    const [cookie] = await sessionCookies(env, new Request(SITE), row);
    const headers = { cookie: cookie!.split(";")[0]! };
    return () => currentClaim(env, new Request(SITE, { headers }));
  };
  const lab = await open(await claim());
  expect(await lab()).toMatchObject({ login: "riya" });
  db.run("DELETE FROM claims WHERE github_id = 'G2'");
  await Bun.sleep(2);
  const home = await open(await claim());
  expect(await home()).toMatchObject({ login: "riya" });
  expect(await lab()).toBeNull();
});

test("a database that fails while LeetCode is linked isn't someone else's account", async () => {
  const summary = () =>
    Response.json({
      data: { matchedUser: { profile: { aboutMe: "my C0DE" } } },
    });
  const { ask, db, env } = await owner(summary);
  db.run(
    "INSERT INTO lc_challenges (github_id, handle, code, expires_at) VALUES ('G1', 'asha-lc', 'C0DE', 9999999999)",
  );
  const batch = env.DB.batch;
  let trips = 0;
  // the first is the session and the code
  env.DB.batch = ((all: never) => {
    if (trips++) throw new Error("D1_ERROR: Network connection lost.");
    return batch(all);
  }) as typeof batch;
  expect(await ask(verify)).toMatchObject({
    status: 503,
    said: { error: "later" },
  });
  expect(logged).toHaveBeenCalledTimes(1);
  // one that is taken still says so
  env.DB.batch = batch;
  db.run(
    "INSERT INTO claims (github_id, person_id, login, claimed_at, consent_version, adult_confirmed_at, updated_at, leetcode, leetcode_verified_at) VALUES ('G2', 'riya', 'riya', '', 'c', '', '', 'asha-lc', '2026-12-01')",
  );
  expect(await ask(verify)).toMatchObject({
    status: 409,
    said: { error: "taken" },
  });
});
