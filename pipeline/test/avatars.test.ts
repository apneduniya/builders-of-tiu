import { afterEach, beforeEach, expect, type Mock, spyOn, test } from "bun:test";
import { mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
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
let fetchSpy: Mock<typeof fetch>;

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
  }) as unknown as typeof fetch) as unknown as Mock<typeof fetch>;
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

const person = (id: string) => ({ id, urls: [`https://avatars.githubusercontent.com/${id}`] });
const crowd = (name: string, n: number) => Array.from({ length: n }, (_, i) => person(`${name}${i}`));
/** As if this person was looked at so many days ago, and had a photo or none. */
const lookedAt = ({ id }: { id: string }, days: number, photo = true) => {
  const at = new Date(Date.now() - days * 86_400_000);
  mkdirSync(dir, { recursive: true });
  mkdirSync(join(root, "markers"), { recursive: true });
  for (const f of photo ? [96, 160, 256, 512].map((size) => join(dir, `${id}-${size}.webp`)) : [join(root, "markers", `${id}.none`)]) {
    writeFileSync(f, "");
    utimesSync(f, at, at);
  }
};
/** Whose photo was asked for since the last time this was called. */
const asked = () => {
  const ids = fetchSpy.mock.calls.map(([url]) => String(url).split("/").at(-1)!);
  fetchSpy.mockClear();
  return ids.sort();
};

test("photos that come due together are looked at ten a build, the longest ago first, and stay until then", async () => {
  const people = crowd("p", 25);
  people.forEach((p, i) => lookedAt(p, 8 + i));
  served = null; // everyone took their photo down
  const left = people.map((p) => p.id);
  for (const many of [10, 10, 5, 0]) {
    const have = await build(people);
    const turn = left.splice(Math.max(0, left.length - 10));
    expect(turn).toHaveLength(many);
    expect(asked()).toEqual(turn.sort());
    expect(have).toEqual(new Set(left));
    expect(files()).toHaveLength(left.length * 4);
  }
});

test("someone new gets their photo at once, however many are due", async () => {
  const people = crowd("p", 15);
  for (const p of people) lookedAt(p, 8);
  served = null;
  await build([...people, ...crowd("new", 12)]);
  const ids = asked();
  expect(ids.filter((id) => id.startsWith("new"))).toHaveLength(12);
  expect(ids).toHaveLength(22);
});

test("photos that always fail don't keep the others from their turn", async () => {
  const bad = crowd("bad", 12);
  const good = crowd("good", 5);
  for (const p of bad) lookedAt(p, 20, false);
  for (const p of good) lookedAt(p, 8);
  served = null;
  await build([...bad, ...good]);
  expect(asked().every((id) => id.startsWith("bad"))).toBe(true);
  await build([...bad, ...good]);
  expect(asked().filter((id) => id.startsWith("good"))).toHaveLength(5);
  // each had its turn, and is left alone for a week
  await build([...bad, ...good]);
  expect(asked()).toEqual([]);
});

test("a photo host that hangs holds a build up once, not once per photo", async () => {
  const people = crowd("p", 8);
  for (const p of people) lookedAt(p, 8);
  let clock = 1;
  const time = spyOn(performance, "now").mockImplementation(() => clock);
  fetchSpy.mockImplementation((async () => {
    clock += 20_000;
    throw new Error("timed out");
  }) as unknown as typeof fetch);
  try {
    expect((await build(people)).size).toBe(7);
    expect(asked()).toHaveLength(1);
    expect((await build(people)).size).toBe(6);
    expect(asked()).toHaveLength(1);
  } finally {
    time.mockRestore();
  }
});
