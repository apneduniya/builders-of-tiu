// What someone signed in can do, on the real migrations. The session, the hourly limit and the write share trips to the
// database (claimWithin in core.ts), so this checks that an old session or one press too many still changes nothing.
import { Database, type SQLQueryBindings } from "bun:sqlite";
import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import * as me from "../functions/api/me";
import * as challenge from "../functions/api/me/leetcode/challenge";
import * as verify from "../functions/api/me/leetcode/verify";
import * as picture from "../functions/api/me/picture";
import * as projects from "../functions/api/me/projects";
import * as repos from "../functions/api/me/repos";
import { type Ctx, type Env, sessionCookies } from "./core";

const SITE = "https://buildersof.example";
const MIGRATIONS = join(import.meta.dir, "../migrations");
const HOUR = 3_600_000;

type Handler = (ctx: Ctx) => Promise<Response>;
type Call = {
  run: Handler;
  path: string;
  method?: string;
  body?: unknown;
  /** the count it adds to, and how many an hour */
  bucket: string;
  max: number;
  /** trips to the database, one after another */
  trips: number;
};
const project = (repo: string) => ({
  repo,
  name: "Notes",
  does: "Keeps notes together",
  kind: "tools",
  tag: "",
  live: "https://notes.example.com",
  about: "",
  demo: "",
  looking: [],
  shots: [],
});
const publish = (repo: string): Call => ({
  run: projects.onRequestPost,
  path: "/api/me/projects",
  method: "POST",
  body: project(repo),
  bucket: "project",
  max: 40,
  trips: 2,
});
const save = (patch: unknown, trips = 1): Call => ({
  run: me.onRequestPatch,
  path: "/api/me",
  method: "PATCH",
  body: patch,
  bucket: "write",
  max: 60,
  trips,
});
const CALLS: Record<string, Call> = {
  "save a year": save({ classOf: 2028 }),
  "save picked projects": save({ pins: ["notes"] }, 2),
  "go back to the site's choice": save({ pins: [] }),
  "open the picker": {
    run: repos.onRequestGet,
    path: "/api/me/repos",
    bucket: "repos",
    max: 60,
    trips: 1,
  },
  "start a project": {
    run: projects.onRequestGet,
    path: "/api/me/projects?repo=alice-gh/notes",
    bucket: "draft",
    max: 120,
    trips: 1,
  },
  "publish a project": publish("alice-gh/notes"),
  "ask for a LeetCode code": {
    run: challenge.onRequestPost,
    path: "/api/me/leetcode/challenge",
    method: "POST",
    body: { handle: "alice_lc" },
    bucket: "lc",
    max: 10,
    trips: 3,
  },
  "check the LeetCode code": {
    run: verify.onRequestPost,
    path: "/api/me/leetcode/verify",
    method: "POST",
    body: {},
    bucket: "lcv",
    max: 20,
    trips: 2,
  },
};

/** Enough of D1 for these routes. A batch is one trip and one transaction, as on D1. */
async function site() {
  const db = new Database(":memory:");
  for (const f of readdirSync(MIGRATIONS).sort())
    db.run(readFileSync(join(MIGRATIONS, f), "utf8"));
  const seen = { trips: 0, redrawn: [] as string[][] };
  const trip = async <T>(work: () => T) => {
    const before = seen.trips;
    await Bun.sleep(1);
    seen.trips = Math.max(seen.trips, before + 1);
    return work();
  };
  const prepare = (sql: string) => ({
    bind: (...v: SQLQueryBindings[]) => ({
      first: () => trip(() => db.query(sql).get(...v)),
      run: () => trip(() => db.query(sql).run(...v)),
      // tidy asks for one on its own, after the answer: not a trip anyone waits for
      all: async () => ({ results: db.query(sql).all(...v) }),
      rows: () => db.query(sql).all(...v),
    }),
  });
  const batch = (all: { rows: () => unknown[] }[]) =>
    trip(() => db.transaction(() => all.map((s) => ({ results: s.rows() })))());
  const env = {
    DB: { prepare, batch } as unknown as D1Database,
    DATA: {
      get: async () => null,
      head: async () => null,
      list: async () => ({ objects: [] }),
    } as unknown as R2Bucket,
    GITHUB_CLIENT_ID: "id",
    GITHUB_CLIENT_SECRET: "secret",
    SESSION_KEY: "k".repeat(32),
    GITHUB_API: "https://github.example",
    LEETCODE_API: "https://leetcode.example",
  } as Env;
  const person = async (g: string, id: string) => {
    db.run(
      "INSERT INTO claims (github_id, person_id, login, claimed_at, consent_version, adult_confirmed_at, updated_at) VALUES (?1, ?2, ?2 || '-gh', '2026-12-01', 'c', '2026-12-01', '2026-12-01')",
      [g, id],
    );
    db.run("INSERT INTO lc_challenges VALUES (?1, ?2, 'C0DE', 9999999999, 0)", [
      g,
      `${id}_lc`,
    ]);
    const [s] = await sessionCookies(env, new Request(SITE), {
      github_id: g,
      person_id: id,
      v: 1,
    });
    return s!.split(";")[0]!;
  };
  const alice = await person("G1", "alice");
  const ask = async (c: Call, cookie = alice) => {
    seen.trips = 0;
    const request = new Request(SITE + c.path, {
      method: c.method ?? "GET",
      headers: { cookie, origin: SITE, "content-type": "application/json" },
      body: c.body === undefined ? undefined : JSON.stringify(c.body),
    });
    const res = await c.run({
      request,
      env,
      redraw: async (tags: string[]) => void seen.redrawn.push(tags),
      // the clean-up of pictures, which is after the answer
      waitUntil: () => {},
    } as unknown as Ctx);
    const said = (await res.json()) as { error?: string; message?: string };
    return { status: res.status, trips: seen.trips, said };
  };
  const all = (table: string) => db.query(`SELECT * FROM ${table}`).all();
  /** everything these routes can change, and `rate` apart, because a refused press is counted too */
  const kept = () =>
    ["claims", "lc_challenges", "projects", "join_requests"].map(all);
  const counted = (c: Call, n: number) =>
    db.run("INSERT OR REPLACE INTO rate VALUES (?, ?, ?)", [
      `${c.bucket}:G1`,
      Math.floor(Date.now() / HOUR),
      n,
    ]);
  return { db, env, ask, all, kept, counted, person, seen };
}

const realFetch = globalThis.fetch;
/** what happens while GitHub or a project's address is being asked */
let meanwhile: () => void = () => {};
const stubs: { mockRestore: () => void }[] = [];
beforeEach(() => {
  meanwhile = () => {};
  stubs.push(
    // one press in twenty also sweeps old rate rows
    spyOn(Math, "random").mockReturnValue(0.5),
    // the same hour from start to end
    spyOn(Date, "now").mockReturnValue(HOUR * 500_000 + 1000),
  );
  globalThis.fetch = (async (to: string | URL) => {
    const { hostname, pathname } = new URL(to);
    if (hostname === "leetcode.example")
      return Response.json({
        data: { matchedUser: { profile: { aboutMe: "C0DE" } } },
      });
    meanwhile();
    if (hostname !== "github.example") return new Response("");
    const repo = {
      name: "notes",
      description: "Notes",
      homepage: "",
      stargazers_count: 1,
      language: "Go",
      private: false,
      fork: false,
    };
    if (pathname.startsWith("/users/")) return Response.json([repo]);
    const [, , owner, name, more] = pathname.split("/");
    if (more === "readme") return new Response("# Notes");
    if (more === "contributors")
      return Response.json([{ login: "alice-gh" }, { login: "bob-gh" }]);
    return Response.json({
      ...repo,
      name,
      full_name: `${owner}/${name}`,
      owner: { login: owner },
    });
  }) as unknown as typeof fetch;
});
afterEach(() => {
  for (const s of stubs.splice(0)) s.mockRestore();
  globalThis.fetch = realFetch;
});

describe.each(Object.entries(CALLS))("%s", (_, call) => {
  test("works, is counted once, and waits for no more trips than it needs", async () => {
    const { ask, all } = await site();
    const { status, trips } = await ask(call);
    expect({ status, trips }).toEqual({ status: 200, trips: call.trips });
    expect(all("rate")).toMatchObject([{ key: `${call.bucket}:G1`, count: 1 }]);
  });

  test("a session ended elsewhere changes nothing and isn't counted", async () => {
    const { db, ask, all, kept, counted, seen } = await site();
    // it was used this hour, so there is a count, and room under the limit
    counted(call, 1);
    for (const end of ["UPDATE claims SET v = 2", "DELETE FROM claims"]) {
      db.run(end);
      const before = kept();
      expect(await ask(call)).toMatchObject({
        status: 401,
        trips: 1,
        said: { error: "signed-out" },
      });
      expect(kept()).toEqual(before);
      expect(all("rate")).toMatchObject([{ count: 1 }]);
    }
    expect(seen.redrawn).toEqual([]);
  });

  test("the last press the limit allows works, the one after changes nothing", async () => {
    const { ask, kept, all, counted, seen } = await site();
    counted(call, call.max - 1);
    expect((await ask(call)).status).toBe(200);
    const before = kept();
    seen.redrawn = [];
    expect(await ask(call)).toMatchObject({
      status: 429,
      trips: 1,
      said: { error: "busy" },
    });
    expect(kept()).toEqual(before);
    expect(seen.redrawn).toEqual([]);
    expect(all("rate")).toMatchObject([{ count: call.max + 1 }]);
  });

  test("of five at once with room for two, two are let in", async () => {
    const { ask, counted } = await site();
    counted(call, call.max - 2);
    const all = await Promise.all(Array.from({ length: 5 }, () => ask(call)));
    expect(all.filter((r) => r.status === 429)).toHaveLength(3);
  });
});

test("a picture is counted once, and not for an old session", async () => {
  const { db, ask, all } = await site();
  const call: Call = {
    run: picture.onRequestPost,
    path: "/api/me/picture",
    method: "POST",
    body: "not a picture",
    bucket: "picture",
    max: 40,
    trips: 1,
  };
  expect(await ask(call)).toMatchObject({ status: 415, trips: 1 });
  expect(all("rate")).toMatchObject([{ key: "picture:G1", count: 1 }]);
  db.run("UPDATE claims SET v = 2");
  expect((await ask(call)).status).toBe(401);
  expect(all("rate")).toMatchObject([{ count: 1 }]);
});

test("picked projects aren't saved for someone who leaves while GitHub is asked", async () => {
  for (const end of ["UPDATE claims SET v = 2", "DELETE FROM claims"]) {
    const { db, ask, all, seen } = await site();
    meanwhile = () => db.run(end);
    expect(await ask(save({ pins: ["notes"] }))).toMatchObject({
      status: 401,
      said: { error: "signed-out" },
    });
    expect(all("claims").filter((c) => (c as { pins: unknown }).pins)).toEqual(
      [],
    );
    expect(seen.redrawn).toEqual([]);
  }
});

test("a save that fails halfway leaves everything as it was", async () => {
  const { db, ask, all, kept, seen } = await site();
  db.run(
    "CREATE TRIGGER broken AFTER UPDATE ON claims BEGIN SELECT RAISE(ABORT, 'broken'); END",
  );
  const before = kept();
  await expect(ask(save({ classOf: 2028 }))).rejects.toThrow("broken");
  expect(kept()).toEqual(before);
  expect(all("rate")).toEqual([]);
  expect(seen.redrawn).toEqual([]);
});

describe("publishing", () => {
  const TAKEN = "Someone has added this one already.";

  test("two people adding the same repo at once: the first has it, the other is told", async () => {
    const { ask, all, person } = await site();
    const bob = await person("G2", "bob");
    const both = await Promise.all([
      ask(publish("team/notes")),
      ask(publish("team/notes"), bob),
    ]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(both.find((r) => r.status === 409)?.said.message).toBe(TAKEN);
    const aliceFirst = both[0]!.status === 200;
    expect(all("projects")).toMatchObject([
      { github_id: aliceFirst ? "G1" : "G2" },
    ]);
    // and later, when the first one's is there to be read
    const late = await ask(publish("team/notes"), aliceFirst ? bob : undefined);
    expect(late.said.message).toBe(TAKEN);
  });

  test("unclaiming in another tab while the address is opened leaves nothing behind", async () => {
    for (const end of ["UPDATE claims SET v = 2", "DELETE FROM claims"]) {
      const { db, ask, all, seen } = await site();
      meanwhile = () => db.run(end);
      expect(await ask(publish("alice-gh/notes"))).toMatchObject({
        status: 401,
        said: { message: "Sign in again to save this." },
      });
      expect(all("projects")).toEqual([]);
      expect(seen.redrawn).toEqual([]);
    }
  });

  test("one we take down while it is being saved stays down", async () => {
    const { db, ask, all } = await site();
    expect((await ask(publish("alice-gh/notes"))).status).toBe(200);
    meanwhile = () => db.run("UPDATE projects SET data = NULL, off = 2");
    const moved = publish("alice-gh/notes");
    moved.body = {
      ...project("alice-gh/notes"),
      live: "https://b.example.com",
    };
    expect((await ask(moved)).said.message).toBe(TAKEN);
    expect(all("projects")).toMatchObject([{ off: 2, data: null }]);
  });

  test("the checks answer in the same order: session, limit, college, what was sent", async () => {
    const { db, ask, counted } = await site();
    const call = { ...publish("x"), body: { repo: "nonsense" } };
    db.run(
      "INSERT INTO join_requests (github_id, login, created_at, college) VALUES ('G1', 'alice-gh', 'now', 'Elsewhere College')",
    );
    expect((await ask(call)).status).toBe(403);
    db.run("UPDATE join_requests SET college = 'TIU'");
    expect(await ask(call)).toMatchObject({
      status: 400,
      trips: 1,
      said: { message: "Pick a repository." },
    });
    counted(call, call.max);
    expect((await ask(call)).status).toBe(429);
    db.run("DELETE FROM claims");
    expect((await ask(call)).status).toBe(401);
  });

  test("listing and taking down ask once before anything is changed", async () => {
    const { ask, all } = await site();
    await ask(publish("alice-gh/notes"));
    const list = { ...CALLS["start a project"]!, path: "/api/me/projects" };
    expect(await ask(list)).toMatchObject({
      status: 200,
      trips: 1,
      said: { projects: [{ name: "Notes" }] },
    });
    const down: Call = {
      ...list,
      run: projects.onRequestDelete,
      method: "DELETE",
      path: "/api/me/projects?repo=Alice-gh/Notes",
    };
    expect(await ask(down)).toMatchObject({ status: 200, trips: 2 });
    expect(all("projects")).toMatchObject([{ off: 1, data: null }]);
  });
});
