// What the site says about one person, asked instead of the list of everyone.
import { expect, test } from "bun:test";
import { onRequestGet } from "../functions/api/person";
import { claimIndexOf } from "../src/lib/claim-index";
import type { Person } from "../src/lib/types";
import type { Ctx } from "./core";

const person = (id: string, more: object = {}) =>
  ({
    id,
    ghId: `node-${id}`,
    name: `Name ${id}`,
    github: `${id}-gh`,
    leetcode: null,
    website: null,
    avatar: true,
    claimed: false,
    gh: { rank: 7, parts: [] },
    lc: null,
    ...more,
  }) as unknown as Person;
const people = [
  person("alice"),
  person("bob", { gh: { rank: null, parts: [] }, lc: { rank: 3 } }),
  person("carol", { gh: null, lc: { rank: null } }),
];

/** What it answers, and which files it read for that. */
async function ask(query: string, index: unknown = claimIndexOf(people)) {
  const read: string[] = [];
  const DATA = {
    get: async (key: string) => {
      read.push(key);
      return index && { json: async () => index };
    },
  };
  const res = await onRequestGet({
    env: { DATA },
    request: new Request(`https://buildersof.example/api/person${query}`),
  } as unknown as Ctx);
  return { status: res.status, body: await res.json(), read };
}

test("one person, as the list has them, for one read and nothing written", async () => {
  const { status, body, read } = await ask("?id=alice");
  expect(status).toBe(200);
  expect(body).toEqual(claimIndexOf(people).people.alice);
  expect(read).toEqual(["claim-index.json"]);
});

test("which boards they are on, and resting isn't the same as not being on one", async () => {
  const boards = async (id: string) => (await ask(`?id=${id}`)).body.boards;
  expect(await boards("alice")).toEqual({ github: 7 });
  expect(await boards("bob")).toEqual({ github: null, leetcode: 3 });
  expect(await boards("carol")).toEqual({ leetcode: null });
});

test("nobody by that id is null, and never anyone else or a list", async () => {
  for (const q of [
    "",
    "?id=",
    "?id=nobody",
    "?id=*",
    "?id=alice,bob",
    "?id=node-alice",
    "?id=__proto__",
    "?id=constructor",
  ])
    expect((await ask(q)).body, q).toBeNull();
});

test("no release yet is an error, not nobody: the header then asks for their settings", async () => {
  await expect(ask("?id=alice", null)).rejects.toThrow("no release");
});
