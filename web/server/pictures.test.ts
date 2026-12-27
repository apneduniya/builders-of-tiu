import { expect, test } from "bun:test";
import type { Env } from "./core";
import { picture } from "./pictures";

const ctx = { waitUntil() {} } as unknown as ExecutionContext;
const bucket = (files: Record<string, string>) =>
  ({
    DATA: {
      get: async (key: string) =>
        key in files
          ? { body: files[key], httpEtag: `"${key}"`, writeHttpMetadata() {} }
          : null,
    },
  }) as unknown as Env;
const ask = async (path: string, files: Record<string, string>) => {
  Object.assign(globalThis, {
    caches: { default: { match: async () => undefined, put: async () => {} } },
  });
  const res = await picture(
    new Request(`https://x.test${path}`),
    bucket(files),
    ctx,
  );
  return res && [res.status, res.ok ? await res.text() : ""];
};

test("a photo without the podium's size yet comes in the size above it", async () => {
  const old = { "avatars/a-96.webp": "s", "avatars/a-256.webp": "l" };
  expect(await ask("/avatars/a-160.webp", old)).toEqual([200, "l"]);
  expect(
    await ask("/avatars/a-160.webp", { ...old, "avatars/a-160.webp": "m" }),
  ).toEqual([200, "m"]);
  expect(await ask("/avatars/b-160.webp", old)).toEqual([404, ""]);
  expect(await ask("/avatars/a-512.webp", old)).toEqual([404, ""]);
  expect(await ask("/u/a/", old)).toBeNull();
});

test("a photo the browser already has isn't sent again, whether we keep a copy or not", async () => {
  const kept = new Map<string, Response>();
  const cache = {
    match: async (url: string) => kept.get(url)?.clone(),
    put: async (url: string, res: Response) => void kept.set(url, res),
  };
  Object.assign(globalThis, { caches: { default: cache } });
  const get = async (has: string, files: Record<string, string>) => {
    const headers = { "if-none-match": has };
    const url = "https://x.test/avatars/a-96.webp";
    return picture(new Request(url, { headers }), bucket(files), ctx);
  };
  const files = { "avatars/a-96.webp": "photo" };
  const tag = '"avatars/a-96.webp"';
  for (const from of ["the bucket", "our copy"]) {
    const res = await get(`W/${tag}`, files);
    expect([res!.status, await res!.text()], from).toEqual([304, ""]);
    expect(res!.headers.get("etag")).toBe(tag);
    expect(res!.headers.get("cache-control")).toContain("max-age=86400");
  }
  const other = await get('"an older photo"', files);
  expect([other!.status, await other!.text()]).toEqual([200, "photo"]);
  kept.clear();
  expect((await get("*", {}))!.status).toBe(404);
});
