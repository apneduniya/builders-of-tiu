// A repository renamed on GitHub after its project was added, on the real migrations: it stays one project.
import { Database, type SQLQueryBindings } from "bun:sqlite";
import { afterEach, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  onRequestDelete,
  onRequestGet,
  onRequestPost,
} from "../functions/api/me/projects";
import { type Ctx, type Env, sessionCookies } from "./core";
import { theirs } from "./projects";

const SITE = "https://buildersof.example";
const MIGRATIONS = join(import.meta.dir, "../migrations");
const SAID = {
  name: "Notes",
  does: "Shares lecture notes by course",
  kind: "study",
  live: "https://notes.example.com",
  about: "",
  demo: "",
  looking: [],
  shots: [],
};

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

async function site() {
  const db = new Database(":memory:");
  for (const f of readdirSync(MIGRATIONS).sort())
    db.run(readFileSync(join(MIGRATIONS, f), "utf8"));
  db.run(
    "INSERT INTO claims (github_id, person_id, login, claimed_at, consent_version, adult_confirmed_at, updated_at) VALUES ('G1', 'asha', 'asha', '', 'c', '', '')",
  );
  const has = (repo: string, by = "G1", off = 0) =>
    db.run(
      "INSERT INTO projects (repo, github_id, person_id, data, off, added_at, updated_at) VALUES (?, ?, 'x', ?, ?, '2026-12-01', '')",
      [repo, by, JSON.stringify({ ...SAID, full: repo }), off],
    );
  has("asha/old");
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
      batch: async (all: { now: () => unknown }[]) =>
        db.transaction(() => all.map((s) => s.now()))(),
    },
    DATA: {
      get: async () => null,
      head: async () => null,
      list: async () => ({ objects: [] }),
    },
    GITHUB_CLIENT_ID: "id",
    GITHUB_CLIENT_SECRET: "secret",
    SESSION_KEY: "k".repeat(32),
    GITHUB_API: "https://github.example",
  } as unknown as Env;
  // GitHub answers for the old name with the repository as it is now
  const names: Record<string, string> = {
    "asha/old": "asha/New",
    "asha/new": "asha/New",
    "asha/other": "asha/other",
  };
  globalThis.fetch = (async (url: string | URL | Request) => {
    const at = new URL(url instanceof Request ? url.url : url);
    if (at.hostname !== "github.example") return new Response("ok");
    const full = names[at.pathname.replace("/repos/", "").toLowerCase()];
    if (!full) return new Response("", { status: 404 });
    return Response.json({
      full_name: full,
      name: full.split("/")[1],
      owner: { login: "asha" },
      private: false,
      homepage: null,
      stargazers_count: 2,
      language: "Go",
    });
  }) as unknown as typeof fetch;
  const [session] = await sessionCookies(env, new Request(SITE), {
    github_id: "G1",
    person_id: "asha",
    v: 1,
  });
  const redrawn: string[][] = [];
  const ask = async (
    handler: (ctx: Ctx) => Promise<Response>,
    query = "",
    init: RequestInit = {},
  ) => {
    const request = new Request(`${SITE}/api/me/projects${query}`, {
      ...init,
      headers: {
        cookie: session!.split(";")[0]!,
        origin: SITE,
        "content-type": "application/json",
      },
    });
    const res = await handler({
      request,
      env,
      redraw: async (tags: string[]) => void redrawn.push(tags),
      waitUntil: () => {},
    } as unknown as Ctx);
    return { status: res.status, said: await res.json() };
  };
  const save = (repo: string, name = "Notes 2") =>
    ask(onRequestPost, "", {
      method: "POST",
      body: JSON.stringify({ ...SAID, name, repo }),
    });
  const rows = () =>
    db
      .query<{ repo: string; by: string; off: number; at: string }, []>(
        "SELECT repo, github_id AS by, off, substr(added_at, 1, 10) AS at FROM projects ORDER BY repo",
      )
      .all();
  return { ask, save, rows, has, redrawn, db };
}

const MOVED = { repo: "asha/new", by: "G1", off: 0, at: "2026-12-01" };

test.each([
  "asha/old",
  "asha/New",
])("opened as %s, it is the project they already have", async (repo) => {
  const { ask } = await site();
  expect(await ask(onRequestGet, `?repo=${repo}`)).toMatchObject({
    status: 200,
    said: { saved: true, name: "Notes", repo: "asha/New", on: "asha/old" },
  });
});

test.each([
  "asha/old",
  "asha/New",
])("saved as %s, it is listed once, by its new name, where it was", async (repo) => {
  const { save, rows, redrawn } = await site();
  expect(await save(repo)).toMatchObject({
    status: 200,
    said: { page: "/u/asha/p/new/" },
  });
  expect(rows()).toEqual([MOVED]);
  expect(redrawn).toEqual([
    ["owner:asha", "release", "profiles", "cheers", "talk:asha/new"],
  ]);
});

test("what people said about it goes along to its new name", async () => {
  const { save, db, redrawn } = await site();
  db.run(
    "INSERT INTO cheers (repo, github_id, at) VALUES ('asha/old', 'G2', ''), ('asha/old', 'G3', ''), ('asha/new', 'G3', ''), ('team/app', 'G2', '')",
  );
  db.run(
    "INSERT INTO comments (id, repo, github_id, text, at) VALUES ('c1', 'asha/old', 'G2', 'Good one', '')",
  );
  expect((await save("asha/old")).status).toBe(200);
  const on = (table: string) =>
    db
      .query<{ who: string }, []>(
        `SELECT github_id AS who FROM ${table} WHERE repo = 'asha/new' ORDER BY who`,
      )
      .all()
      .map((r) => r.who);
  // one cheer each, also from someone who found it under both names
  expect([on("cheers"), on("comments")]).toEqual([["G2", "G3"], ["G2"]]);
  expect(redrawn[0]).toContain("talk:asha/new");
});

test("one that is listed twice already becomes one again", async () => {
  const { save, rows, has } = await site();
  has("asha/new");
  expect((await save("asha/old")).status).toBe(200);
  expect(rows()).toEqual([MOVED]);
});

test("when a teammate added it under the new name, nothing is lost", async () => {
  const { save, rows, has } = await site();
  has("asha/new", "G2");
  expect((await save("asha/old")).status).toBe(409);
  expect(rows().map((r) => [r.repo, r.by])).toEqual([
    ["asha/new", "G2"],
    ["asha/old", "G1"],
  ]);
});

test("one we took down doesn't come back under another name", async () => {
  const { ask, save, rows, has } = await site();
  await ask(onRequestDelete, "?repo=asha/old", { method: "DELETE" });
  has("asha/older", "G1", 2);
  const before = rows();
  const github = globalThis.fetch;
  globalThis.fetch = ((url: string | URL | Request) =>
    github(
      String(url).replace("asha/older", "asha/new"),
    )) as unknown as typeof fetch;
  expect((await save("asha/New")).status).toBe(409);
  expect(rows()).toEqual(before);
});

test("another project of theirs is still added beside it", async () => {
  const { save, rows, redrawn } = await site();
  expect((await save("asha/other")).status).toBe(200);
  expect(rows().map((r) => r.repo)).toEqual(["asha/old", "asha/other"]);
  expect(redrawn).toEqual([["owner:asha", "release"]]);
});

test("a teammate who took it down leaves it to the repository's owner, not to everyone who worked on it", async () => {
  const { ask, save, rows, has } = await site();
  has("asha/other", "G2", 1);
  has("team/app", "G2", 1);
  expect(await ask(onRequestGet, "?repo=asha/other")).toMatchObject({
    status: 200,
    said: { saved: false },
  });
  expect((await save("asha/other")).status).toBe(200);
  expect(rows()).toContainEqual({ ...MOVED, repo: "asha/other" });
  expect((await save("team/app")).status).toBe(409);
});

test("one a teammate has up stays theirs", async () => {
  const { save, rows, has } = await site();
  has("asha/other", "G2");
  expect((await save("asha/other")).status).toBe(409);
  expect(rows()).toContainEqual({ ...MOVED, repo: "asha/other", by: "G2" });
});

test("one that was taken down counts towards the twelve when it comes back", async () => {
  const { ask, save, rows, has } = await site();
  for (let i = 1; i <= 11; i++) has(`asha/p${i}`);
  await ask(onRequestDelete, "?repo=asha/p1", { method: "DELETE" });
  expect((await save("asha/other")).status).toBe(200);
  expect(await save("asha/p1")).toMatchObject({
    status: 409,
    said: { message: "You have 12 here. Take one down to add another." },
  });
  expect(rows().filter((r) => !r.off)).toHaveLength(12);
  // changing one that is up is no addition
  expect((await save("asha/other", "Other")).status).toBe(200);
});

test("someone with one commit among hundreds of people has worked on it", async () => {
  const crowd = Array.from({ length: 150 }, (_, i) => ({ login: `dev${i}` }));
  globalThis.fetch = (async (url: string | URL | Request) => {
    const at = new URL(url instanceof Request ? url.url : url);
    if (at.pathname.endsWith("/contributors"))
      return Response.json(crowd.slice(0, 100));
    if (at.pathname.endsWith("/commits"))
      return Response.json(
        crowd.some((c) => c.login === at.searchParams.get("author"))
          ? [{ sha: "a" }]
          : [],
      );
    return Response.json({
      full_name: "org/app",
      name: "app",
      owner: { login: "org" },
      private: false,
      homepage: null,
      stargazers_count: 2,
      language: "Go",
    });
  }) as unknown as typeof fetch;
  const env = { GITHUB_API: "https://github.example" } as unknown as Env;
  expect(await theirs(env, "dev120", "org/app")).toMatchObject({
    full: "org/app",
  });
  expect(await theirs(env, "stranger", "org/app")).toBe("not-yours");
});
