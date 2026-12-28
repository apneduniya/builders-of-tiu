import { afterEach, expect, spyOn, test } from "bun:test";
import { api } from "./client";

const answer = (body: string, status = 200) =>
  spyOn(globalThis, "fetch").mockImplementation(
    (async () => new Response(body, { status })) as unknown as typeof fetch,
  );
let fetched: ReturnType<typeof answer>;
afterEach(() => fetched.mockRestore());

const HALF = '{"login":"someone","pers';

test("a read whose answer was cut off fails, so it is asked for again", async () => {
  fetched = answer(HALF);
  await expect(api("/api/join")).rejects.toThrow();
});

test("a save that went through still counts when its answer was cut off", async () => {
  fetched = answer(HALF);
  expect(await api("/api/join", { method: "POST" })).toMatchObject({
    ok: true,
    data: {},
  });
});

test("a refusal without words is still a refusal", async () => {
  fetched = answer("<html>", 502);
  expect(await api("/api/me")).toMatchObject({ ok: false, status: 502 });
});
