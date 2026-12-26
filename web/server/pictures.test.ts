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
