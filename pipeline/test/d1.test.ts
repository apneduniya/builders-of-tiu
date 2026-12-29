import { afterEach, expect, test } from "bun:test";
import { sql } from "../src/lib/d1";

const real = globalThis.fetch;
process.env.CLOUDFLARE_ACCOUNT_ID ??= "test";
afterEach(() => {
  globalThis.fetch = real;
});

/** Cloudflare drops the first `drops` questions. Says how many were asked. */
function cloudflare(drops: number) {
  const asked = { times: 0 };
  globalThis.fetch = (async () => {
    if (++asked.times <= drops) throw new DOMException("The operation timed out.", "TimeoutError");
    return Response.json({ success: true, result: [{ results: [{ n: 1 }] }] });
  }) as unknown as typeof fetch;
  return asked;
}

test("a question that only reads is asked again, once", async () => {
  const asked = cloudflare(1);
  expect(await sql<{ n: number }>(" SELECT 1 AS n")).toEqual([{ n: 1 }]);
  expect(asked.times).toBe(2);
  cloudflare(2);
  await expect(sql("SELECT 1")).rejects.toThrow("timed out");
});

test("one that writes is never sent twice", async () => {
  const asked = cloudflare(1);
  await expect(sql("INSERT INTO instant (github_id) SELECT ?1", "x")).rejects.toThrow("timed out");
  expect(asked.times).toBe(1);
});
