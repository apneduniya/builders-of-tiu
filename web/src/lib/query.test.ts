import { afterEach, expect, test } from "bun:test";
import type { NewPerson } from "./new-people";
import { makeQueryClient, newQuery } from "./query";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});
const answers = (...all: (NewPerson[] | null)[]) => {
  globalThis.fetch = (async () => {
    const next = all.shift();
    if (!next) throw new Error("offline");
    return Response.json(next);
  }) as unknown as typeof fetch;
};

test("someone who just joined stays while the list of new people can't be asked for", async () => {
  const client = makeQueryClient();
  const ask = () => client.fetchQuery({ ...newQuery, staleTime: 0 });
  const joined = [{ id: "new" } as NewPerson];
  // nobody known yet: one slip is asked again, and no answer is nobody
  answers(null, joined);
  expect(await ask()).toEqual(joined);
  answers(null, null);
  expect(await ask()).toEqual(joined);
  expect(await makeQueryClient().fetchQuery(newQuery)).toEqual([]);
  answers([]);
  expect(await ask()).toEqual([]);
});
