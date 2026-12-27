// /api/new on the real migrations: who it shows, and what it asks of the database for that.
import { Database } from "bun:sqlite";
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { onRequestGet } from "../functions/api/new";
import type { Ctx } from "./core";

const MIGRATIONS = join(import.meta.dir, "../migrations");
const PHOTO = `data:image/webp;base64,${"A".repeat(5_000)}`;

function site() {
  const db = new Database(":memory:");
  for (const f of readdirSync(MIGRATIONS).sort())
    db.run(readFileSync(join(MIGRATIONS, f), "utf8"));
  /** the release's claim index: GitHub id -> profile */
  const byNode: Record<string, string> = {};
  /** joined in this order; without `data` there is nothing to show of them */
  const joins = (n: number, data: object | null = {}) => {
    const id = `U_${n}`;
    db.run(
      "INSERT INTO claims (github_id, person_id, login, claimed_at, consent_version, adult_confirmed_at, updated_at, number) VALUES (?1, ?2, ?3, ?4, 'c', '', '', ?5)",
      [id, `p${n}`, `P${n}`, new Date(n * 60_000).toISOString(), n],
    );
    db.run("INSERT INTO instant VALUES (?1, '', ?2)", [
      id,
      data && JSON.stringify({ name: `Person ${n}`, photo: PHOTO, ...data }),
    ]);
    return id;
  };
  const seen = { asked: 0, rows: 0, from: [] as unknown[], down: false };
  const ask = async (index: object | null = { byNode, people: {} }) => {
    Object.assign(seen, { asked: 0, rows: 0, from: [] });
    const prepare = (sql: string) => ({
      all: async () => {
        seen.asked++;
        if (seen.down) throw new Error("D1 is down");
        const results = db.query(sql).all();
        seen.rows += results.length;
        return { results };
      },
    });
    const env = {
      DB: {
        withSession: (from: unknown) => {
          seen.from.push(from);
          return { prepare };
        },
      },
      DATA: { get: async () => index && { json: async () => index } },
    };
    const res = await onRequestGet({ env } as unknown as Ctx);
    const people = (await res.json()) as { id: string }[];
    return { res, people, ids: people.map((p) => p.id) };
  };
  return { db, byNode, joins, seen, ask };
}

describe("who is new", () => {
  test("someone who just joined, as the next release will have them", async () => {
    const { byNode, joins, seen, ask } = site();
    byNode[joins(1)] = "p1";
    joins(2, { rank: 7 });
    const { res, people } = await ask();
    expect(people as unknown[]).toEqual([
      {
        name: "Person 2",
        photo: PHOTO,
        rank: 7,
        id: "p2",
        login: "P2",
        number: 2,
      },
    ]);
    expect(res.headers.get("Cache-Control")).toBe("public, max-age=5");
    expect(seen.from).toEqual(["first-unconstrained"]);
  });

  test("the newest, however many joined before them", async () => {
    const { byNode, joins, ask } = site();
    for (let n = 1; n <= 210; n++) byNode[joins(n)] = `p${n}`;
    joins(211);
    joins(212);
    expect((await ask()).ids).toEqual(["p211", "p212"]);
  });

  test("not someone taken off the board after a release had them", async () => {
    const { joins, ask } = site();
    joins(1, null); // the instant-join service clears them once they are on the site
    expect((await ask()).ids).toEqual([]);
  });

  test("not someone who hid their profile", async () => {
    const { db, joins, ask } = site();
    joins(1);
    joins(2);
    db.run("UPDATE claims SET hidden = 1 WHERE person_id = 'p1'");
    expect((await ask()).ids).toEqual(["p2"]);
  });
});

test("one question, and once the published are cleared it brings only who is new", async () => {
  const { db, byNode, joins, seen, ask } = site();
  for (let n = 1; n <= 40; n++) byNode[joins(n)] = `p${n}`;
  db.run("UPDATE instant SET data = NULL");
  expect((await ask()).ids).toEqual([]);
  expect(seen).toMatchObject({ asked: 1, rows: 0 });
  joins(41);
  expect((await ask()).ids).toEqual(["p41"]);
  expect(seen).toMatchObject({ asked: 1, rows: 1 });
});

test("a release that lost everyone doesn't bring everyone's photo: the newest 200, first come first", async () => {
  const { joins, ask } = site();
  for (let n = 1; n <= 250; n++) joins(n);
  const { ids } = await ask();
  expect(ids).toHaveLength(200);
  expect([ids[0], ids.at(-1)]).toEqual(["p51", "p250"]);
});

test("a database that doesn't answer is an error, never an empty list to keep", async () => {
  const { joins, seen, ask } = site();
  joins(1);
  seen.down = true;
  await expect(ask()).rejects.toThrow("D1 is down");
});

test("without a claim index nobody can be told apart: an error, as before", async () => {
  const { joins, ask } = site();
  joins(1);
  await expect(ask(null)).rejects.toThrow("claim index");
});
