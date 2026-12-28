import { afterAll, expect, test } from "bun:test";
import sharp from "sharp";
import type { Env } from "./core";
import { bytes, dangerous, opens, pictureOf } from "./projects";

const blank = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: "#4a8" } });

test("a picture is known by what is in it, with its size", async () => {
  const jpg = await blank(1600, 1000).jpeg().toBuffer();
  const photo = await blank(300, 200)
    .withExif({ IFD0: { Copyright: "x".repeat(500) } })
    .jpeg({ progressive: true })
    .toBuffer();
  const webp = await blank(801, 499).webp().toBuffer();
  const lossless = await blank(801, 499).webp({ lossless: true }).toBuffer();
  const alpha = await blank(640, 400)
    .ensureAlpha(0.5)
    .withExif({ IFD0: { Copyright: "x" } })
    .webp()
    .toBuffer();
  expect(pictureOf(jpg)).toEqual({ type: "jpg", width: 1600, height: 1000 });
  expect(pictureOf(photo)).toEqual({ type: "jpg", width: 300, height: 200 });
  expect(pictureOf(webp)).toEqual({ type: "webp", width: 801, height: 499 });
  expect(pictureOf(lossless)).toEqual({
    type: "webp",
    width: 801,
    height: 499,
  });
  expect(pictureOf(alpha)).toEqual({ type: "webp", width: 640, height: 400 });
  // cut short, another kind, or only dressed as one
  for (const at of [0, 2]) expect(pictureOf(jpg.with(at, 0))).toBeNull();
  expect(pictureOf(jpg.subarray(0, 12))).toBeNull();
  expect(pictureOf(await blank(10, 10).png().toBuffer())).toBeNull();
  for (const s of [
    "",
    "<svg onload=alert(1)>",
    "RIFF0000WEBP<script>",
    "\u00ff\u00d8\u00ff<html>",
  ])
    expect(pictureOf(Uint8Array.from(s, (c) => c.charCodeAt(0)))).toBeNull();
});

test("an upload stops at the limit, whatever length it says", async () => {
  const req = (n: number) =>
    new Request("https://x.example/", {
      method: "POST",
      body: new Uint8Array(n),
    });
  expect((await bytes(req(100), 100))?.length).toBe(100);
  expect(await bytes(req(101), 100)).toBeNull();
  expect((await bytes(new Request("https://x.example/"), 100))?.length).toBe(0);
});

const real = globalThis.fetch;
afterAll(() => {
  globalThis.fetch = real;
});
test("a link is followed to where it ends, and both ends are asked about", async () => {
  const env = { SAFE_BROWSING_API_KEY: "k" } as Env;
  const answer = (status: number, url: string) => {
    const r = new Response("", { status });
    Object.defineProperty(r, "url", { value: url });
    globalThis.fetch = (async () => r) as unknown as typeof fetch;
  };
  answer(200, "https://end.example/");
  expect(await opens(env, "https://short.example/a", "own")).toBe(
    "https://end.example/",
  );
  answer(404, "https://short.example/a");
  expect(await opens(env, "https://short.example/a", "own")).toBeNull();
  let asked = "";
  globalThis.fetch = (async (_: string, init: RequestInit) => {
    asked = String(init.body);
    return Response.json({ matches: [{}] });
  }) as unknown as typeof fetch;
  expect(
    await dangerous(env, ["https://short.example/a", "https://end.example/"]),
  ).toBe(true);
  expect(asked).toContain("short.example");
  expect(asked).toContain("end.example");
});
