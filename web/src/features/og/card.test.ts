import { expect, mock, test } from "bun:test";

test("a scene or a font that couldn't be read once is read again for the next image", async () => {
  let up = false;
  let reads = 0;
  mock.module("./files", () => ({
    ogFile: async () => {
      reads++;
      if (!up) throw new Error("storage is down");
      return new ArrayBuffer(1);
    },
    ogPhoto: async () => null,
  }));
  mock.module("server-only", () => ({}));
  mock.module("next/og", () => ({ ImageResponse: class {} }));
  const { riverPng, shareImage } = await import("./card");
  const draw = () => shareImage(null as never);
  await expect(riverPng("stand")).rejects.toThrow("storage is down");
  await expect(draw()).rejects.toThrow("storage is down");
  up = true;
  expect(await riverPng("stand")).toStartWith("data:image/png;base64,");
  await draw();
  // kept from then on
  const before = reads;
  await riverPng("stand");
  await draw();
  expect(reads).toBe(before);
});
