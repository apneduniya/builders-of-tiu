// Someone who claimed as "alice" and is "alice-new" on GitHub now: the site knows them by the account, on the real migrations.
import { Database, type SQLQueryBindings } from "bun:sqlite";
import { afterEach, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { onRequestGet as callback } from "../functions/api/auth/callback";
import { onRequestPost as cheer } from "../functions/api/cheer";
import { onRequestDelete as takeAway } from "../functions/api/comments";
import { onRequestGet, onRequestPatch } from "../functions/api/me";
import { onRequestDelete } from "../functions/api/me/projects";
import { onRequestPost as unclaim } from "../functions/api/me/unclaim";
import { onRequestGet as talk } from "../functions/api/talk";
import { type Ctx, type Env, sessionCookies, sign } from "./core";

const SITE = "https://buildersof.example";
const MIGRATIONS = join(import.meta.dir, "../migrations");
const KEY = "k".repeat(32);

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

async function site() {
  const db = new Database(":memory:");
  for (const f of readdirSync(MIGRATIONS).sort())
    db.run(readFileSync(join(MIGRATIONS, f), "utf8"));
  db.run(
    "INSERT INTO claims (github_id, person_id, login, claimed_at, consent_version, adult_confirmed_at, updated_at) VALUES ('G1', 'alice', 'alice', '', 'c', '', '')",
  );
  db.run(
    "INSERT INTO projects (repo, github_id, person_id, data, added_at, updated_at) VALUES ('alice/app', 'G1', 'alice', '{}', '', '')",
  );
  const stored = (sql: string) => ({
    bind: (...v: SQLQueryBindings[]) => ({
      first: async () => db.query(sql).get(...v),
      run: async () => db.query(sql).run(...v),
      all: async () => ({ results: db.query(sql).all(...v) }),
      now: () => ({ results: db.query(sql).all(...v) }),
    }),
  });
  const kept = `uploads/alice-${"a".repeat(16)}.webp`;
  // whoever has the name now, and has pictures of their own
  const others = `uploads/alice-new-${"b".repeat(16)}.webp`;
  const files = new Set([kept, others]);
  const waits: Promise<unknown>[] = [];
  const redrawn: string[][] = [];
  const env = {
    DB: {
      prepare: stored,
      batch: async (all: { now: () => unknown }[]) => all.map((s) => s.now()),
    },
    DATA: {
      get: async (file: string) =>
        file === "listed.json"
          ? null
          : {
              json: async () => ({
                byNode: { G1: "alice-new" },
                people: { "alice-new": { name: "Alice New", avatar: true } },
              }),
            },
      list: async ({ prefix }: { prefix: string }) => ({
        objects: [...files]
          .filter((k) => k.startsWith(prefix))
          .map((key) => ({ key, uploaded: new Date() })),
      }),
      delete: async (keys: string[]) => {
        for (const k of keys) files.delete(k);
      },
    },
    GITHUB_CLIENT_ID: "id",
    GITHUB_CLIENT_SECRET: "secret",
    SESSION_KEY: KEY,
  } as unknown as Env;
  const [session] = await sessionCookies(env, new Request(SITE), {
    github_id: "G1",
    person_id: "alice",
    v: 1,
  });
  const ask = async (
    handler: (ctx: Ctx) => Promise<Response>,
    path: string,
    init: RequestInit = {},
    cookie = `${session!.split(";")[0]}; bt_in=alice`,
  ) => {
    const request = new Request(`${SITE}${path}`, {
      ...init,
      headers: { cookie, origin: SITE, "content-type": "application/json" },
    });
    const res = await handler({
      request,
      env,
      redraw: async (tags: string[]) => void redrawn.push(tags),
      waitUntil: (p: Promise<unknown>) => void waits.push(p),
    } as unknown as Ctx);
    await Promise.all(waits);
    return res;
  };
  const hint = (res: Response) =>
    res.headers.getSetCookie().find((c) => c.startsWith("bt_in="));
  return { ask, redrawn, files, kept, others, hint, db };
}

test("settings lead to the page they have now, and the browser learns which one is theirs", async () => {
  const { ask, hint } = await site();
  const res = await ask(onRequestGet, "/api/me");
  expect(await res.json()).toMatchObject({ personId: "alice-new" });
  expect(hint(res)).toStartWith("bt_in=alice-new;");
});

test("a save redraws the page they have now", async () => {
  const { ask, redrawn } = await site();
  const init = { method: "PATCH", body: JSON.stringify({ dept: "IT" }) };
  const res = await ask(onRequestPatch, "/api/me", init);
  expect(await res.json()).toMatchObject({ personId: "alice-new", dept: "IT" });
  expect(redrawn).toEqual([["owner:alice-new", "release"]]);
});

test("taking a project down redraws the page they have now", async () => {
  const { ask, redrawn } = await site();
  const path = "/api/me/projects?repo=alice/app";
  expect((await ask(onRequestDelete, path, { method: "DELETE" })).status).toBe(
    200,
  );
  expect(redrawn).toEqual([["owner:alice-new", "release", "profiles"]]);
});

test("unclaiming still deletes the pictures they added under the old name, and nobody else's", async () => {
  const { ask, redrawn, files, others } = await site();
  await ask(unclaim, "/api/me/unclaim", { method: "POST" });
  expect([...files]).toEqual([others]);
  expect(redrawn).toEqual([
    ["owner:alice-new", "release", "profiles", "cheers"],
  ]);
});

test("what they said and built is theirs under the name they have now", async () => {
  const { ask, db } = await site();
  db.run(
    "INSERT INTO comments (id, repo, github_id, text, at) VALUES ('aaaaaaaaaaaaaaaa', 'alice/app', 'G1', 'Thanks', '1'), ('bbbbbbbbbbbbbbbb', 'alice/app', 'G9', 'Spam', '2')",
  );
  db.run(
    "INSERT INTO claims (github_id, person_id, login, claimed_at, consent_version, adult_confirmed_at, updated_at) VALUES ('G9', 'other', 'other', '', 'c', '', '')",
  );
  const said = (await (await ask(talk, "/api/talk?repo=alice/app")).json()) as {
    threads: { by: { id: string; name: string } }[];
    you: object;
  };
  expect(said.threads.map((t) => t.by)).toMatchObject([
    { id: "other" },
    { id: "alice-new", name: "Alice New" },
  ]);
  expect(said.you).toMatchObject({ id: "alice-new", maker: true, crew: true });
  // still the maker: no cheering their own, and anyone's comment on it can go
  const own = { repo: "alice/app", on: true, note: null };
  const init = { method: "POST", body: JSON.stringify(own) };
  expect((await ask(cheer, "/api/cheer", init)).status).toBe(403);
  const spam = "/api/comments?id=bbbbbbbbbbbbbbbb";
  expect((await ask(takeAway, spam, { method: "DELETE" })).status).toBe(200);
});

test("signing in from the page they have now isn't a mismatch", async () => {
  const { ask, hint } = await site();
  globalThis.fetch = (async () =>
    Response.json({
      access_token: "t",
      node_id: "G1",
      id: 1,
      login: "alice-new",
    })) as unknown as typeof fetch;
  const from = async (u: string) => {
    const st = { state: "s", verifier: "v", u, mode: "signin", adult: false };
    const oa = await sign(KEY, "oauth", st, 60);
    return ask(callback, "/api/auth/callback?code=c&state=s", {}, `oa=${oa}`);
  };
  const res = await from("alice-new");
  expect(res.headers.get("location")).toEndWith("/me/");
  expect(hint(res)).toStartWith("bt_in=alice-new;");
  expect((await from("alice")).headers.get("location")).toContain(
    "r=mismatch&as=alice-new&own=alice-new",
  );
});
