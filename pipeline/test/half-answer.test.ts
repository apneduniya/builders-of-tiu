import { afterEach, expect, test } from "bun:test";
import { gql, NotFound, openUser } from "../src/sources/github";

process.env.GITHUB_TOKEN ??= "test";
const real = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = real;
});
const says = (body: object) => {
  globalThis.fetch = (async () => Response.json(body)) as unknown as typeof fetch;
};

test("nothing beside an error isn't \"no such account\"; GitHub saying so is", async () => {
  says({ data: { user: null }, errors: [{ type: "SERVICE_UNAVAILABLE", message: "try later" }] });
  const e = await openUser("ann").catch((e) => e);
  expect(e.message).toBe("try later");
  expect(e).not.toBeInstanceOf(NotFound);
  says({ data: { user: null }, errors: [{ type: "NOT_FOUND", message: "no user" }] });
  expect(await openUser("ann").catch((e) => e)).toBeInstanceOf(NotFound);
  // half of what was asked for is still worth having
  says({ data: { a: { id: "1" }, b: null }, errors: [{ message: "b is too big" }] });
  expect(await gql<object>("{a b}", {})).toEqual({ a: { id: "1" }, b: null });
});
