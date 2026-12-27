// What the instant-join service leaves in the site's database, on its real migrations: Cloudflare's API answers from SQLite here.
import { Database, type SQLQueryBindings } from "bun:sqlite";
import { afterEach, beforeEach, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { published, resume, takeOff } from "../src/instant";

const MIGRATIONS = join(import.meta.dir, "../../web/migrations");
const real = globalThis.fetch;
process.env.CLOUDFLARE_ACCOUNT_ID ??= "test";

let db: Database;
/** on the live site, by GitHub id */
let live: Record<string, string>;
let asked: string[];
/** what the database refuses */
let down: RegExp | null;
beforeEach(() => {
  db = new Database(":memory:");
  for (const f of readdirSync(MIGRATIONS).sort()) db.run(readFileSync(join(MIGRATIONS, f), "utf8"));
  [live, asked, down] = [{}, [], null];
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    if (url.endsWith("/claim-index.json")) return Response.json({ byNode: live });
    const { sql, params } = JSON.parse(init!.body as string) as { sql: string; params: SQLQueryBindings[] };
    asked.push(sql);
    if (down?.test(sql)) throw new DOMException("The operation timed out.", "TimeoutError");
    return Response.json({ success: true, result: [{ results: db.query(sql).all(...params) }] });
  }) as unknown as typeof fetch;
});
afterEach(async () => {
  // forgets everyone, for the next test
  down = null;
  live = Object.fromEntries(rows().map((r) => [r.id, r.id]));
  await published();
  globalThis.fetch = real;
});

const joins = (id: string, data: object | null = { name: id }) => {
  db.run("INSERT INTO claims (github_id, person_id, login, claimed_at, consent_version, adult_confirmed_at, updated_at) VALUES (?1, ?1, ?1, '', 'c', '', '')", [id]);
  db.run("INSERT INTO instant VALUES (?1, 'then', ?2)", [id, data && JSON.stringify(data)]);
};
const rows = () => db.query<{ id: string; there: number }, []>("SELECT github_id AS id, data IS NOT NULL AS there FROM instant ORDER BY id").all();

test("whoever is on the site is cleared, and their row stays so nobody works them out again", async () => {
  for (const id of ["a", "b", "new"]) joins(id);
  await resume(); // the rows from before this was cleared, after a restart
  live = { a: "a", b: "b", someone: "else" };
  await published();
  expect(rows()).toEqual([{ id: "a", there: 0 }, { id: "b", there: 0 }, { id: "new", there: 1 }]);
  // the one who isn't there yet is still waited for
  live.new = "new";
  await published();
  expect(rows().at(-1)).toEqual({ id: "new", there: 0 });
  // and then there is nothing left to ask
  asked = [];
  await published();
  await takeOff();
  expect(asked).toEqual([]);
});

test("a database that doesn't answer is asked again next time", async () => {
  joins("a");
  await resume();
  live = { a: "a" };
  down = /^UPDATE/;
  await expect(published()).rejects.toThrow("timed out");
  expect(rows()).toEqual([{ id: "a", there: 1 }]);
  down = null;
  await published();
  expect(rows()).toEqual([{ id: "a", there: 0 }]);
});

test("someone who unclaimed meanwhile isn't brought back", async () => {
  joins("a");
  await resume();
  db.run("DELETE FROM instant");
  live = { a: "a" };
  await published();
  expect(rows()).toEqual([]);
});
