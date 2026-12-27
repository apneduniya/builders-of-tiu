import { afterEach, beforeEach, expect, spyOn, test } from "bun:test";
import { mkdtempSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { isIdenticon, syncAvatars } from "../src/avatars";

const SIZE = 460;
const LINES = [63, 180, 288, 387]; // columns the check samples in the original, and which blur away in the 256 px copy
const FILES = ["x-160.webp", "x-256.webp", "x-512.webp", "x-96.webp"];
const LISTED = [{ id: "x", urls: ["https://avatars.githubusercontent.com/x"] }];

/** Two flat halves and four thin lines in a third colour: just enough to pass as a photo at full size. */
const pixels = Buffer.alloc(SIZE * SIZE * 3);
for (let y = 0; y < SIZE; y++)
  for (let x = 0; x < SIZE; x++) pixels.set(LINES.includes(x) ? [200, 30, 30] : y < SIZE / 2 ? [250, 250, 250] : [20, 20, 20], (y * SIZE + x) * 3);
const plainish = await sharp(pixels, { raw: { width: SIZE, height: SIZE, channels: 3 } }).png().toBuffer();
const flat = await sharp({ create: { width: SIZE, height: SIZE, channels: 3, background: "#eee" } }).png().toBuffer();

let root: string;
let dir: string;
let served: Buffer | null; // null: the source answers 500
let downloads: number;
let fetchSpy: { mockRestore(): void };

const build = (sources = LISTED, now = Date.now()) => syncAvatars(dir, sources, now, join(root, "markers"));
const files = () => readdirSync(dir).sort();
const times = () => files().map((f) => statSync(join(dir, f)).mtimeMs);

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "avatars-"));
  dir = join(root, "avatars");
  served = plainish;
  downloads = 0;
  fetchSpy = spyOn(globalThis, "fetch").mockImplementation((async () => {
    downloads++;
    return served ? new Response(new Uint8Array(served)) : new Response("", { status: 500 });
  }) as unknown as typeof fetch);
});

afterEach(() => {
  fetchSpy.mockRestore();
  rmSync(root, { recursive: true, force: true });
});

test("a photo whose small copy looks like a default picture is downloaded and written once", async () => {
  await build();
  // what makes this picture the hard case: the original passes, the saved copy doesn't
  expect(await isIdenticon(plainish)).toBe(false);
  expect(await isIdenticon(join(dir, "x-256.webp"))).toBe(true);

  const written = times();
  await build();
  expect(await build()).toEqual(new Set(["x"]));
  expect(downloads).toBe(1);
  expect(files()).toEqual(FILES);
  expect(times()).toEqual(written);
});

test("the photo stays when its source fails on the next build", async () => {
  await build();
  served = null;
  expect(await build()).toEqual(new Set(["x"]));
  expect(files()).toEqual(FILES);
});

test("a photo swapped for a default picture is gone at the weekly refresh", async () => {
  await build();
  served = flat;
  expect(await build(LISTED, Date.now() + 8 * 86_400_000)).toEqual(new Set());
  expect(files()).toEqual([]);
});

test("the photo goes when its owner is no longer listed", async () => {
  await build();
  expect(await build([])).toEqual(new Set());
  expect(files()).toEqual([]);
});
