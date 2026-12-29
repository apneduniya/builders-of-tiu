import { afterAll, beforeEach, expect, test } from "bun:test";
import { S3Client } from "bun";
import { get, patience, put, remove } from "./bucket";

type Seen = { line: string; type: string | null; bytes: Uint8Array };
let seen: Seen[] = [];
let answer: (key: string) => Response;
const server = Bun.serve({
  port: 0,
  async fetch(req) {
    const { pathname } = new URL(req.url);
    seen.push({
      line: `${req.method} ${pathname}`,
      type: req.headers.get("content-type"),
      bytes: await req.bytes(),
    });
    return answer(pathname);
  },
});
/** A line that does as it's told: what it reads and says is up to each test. */
let got = 0;
let closed = 0;
let onData: (socket: Bun.Socket, first: boolean) => void;
const line = Bun.listen({
  hostname: "127.0.0.1",
  port: 0,
  socket: {
    data(socket, d) {
      const first = got === 0;
      got += d.length;
      onData(socket, first);
    },
    close() {
      closed++;
    },
  },
});
const keys = { accessKeyId: "id", secretAccessKey: "secret", bucket: "b" };
const r2 = { ...keys, endpoint: server.url.origin };
const bad = { ...keys, endpoint: `http://127.0.0.1:${line.port}` };
const missing = () =>
  new Response("<Error><Code>NoSuchKey</Code></Error>", { status: 404 });

beforeEach(() => {
  seen = [];
  got = closed = 0;
  answer = () => new Response("");
});
afterAll(() => {
  server.stop(true);
  line.stop(true);
});

test("sends what S3Client sends: the same address, type and bytes", async () => {
  const s3 = new S3Client(r2);
  const files: [string, string | Buffer, string?][] = [
    ["releases/20261228T000000-a.json", '{"name":"Zoë"}', "application/json"],
    ["avatars/a-256.webp", Buffer.from([0, 255, 1]), "image/webp"],
    ["projects/a_b--c.d-1.svg", "<svg/>", "image/svg+xml"],
    ["og/fonts/a.ttf", Buffer.from("font")],
  ];
  for (const [key, body, type] of files) {
    await s3.write(key, body, type ? { type } : {});
    await put(r2, key, body, type);
    await s3.delete(key);
    await remove(r2, key);
  }
  expect(seen).toHaveLength(files.length * 4);
  for (let i = 0; i < seen.length; i += 2) expect(seen[i + 1]).toEqual(seen[i]);
});

test("nothing there is null, and only when R2 says so", async () => {
  answer = missing;
  expect(await get(r2, "current.json")).toBeNull();
  answer = () => new Response('{"people":9}');
  expect(await get(r2, "current.json")).toBe('{"people":9}');
  answer = () => new Response("", { status: 404 });
  expect(get(r2, "current.json")).rejects.toThrow("404");
  answer = () =>
    new Response("<Error><Code>SlowDown</Code></Error>", { status: 503 });
  expect(get(r2, "current.json")).rejects.toThrow("503 SlowDown");
  expect(put(r2, "a.json", "{}")).rejects.toThrow("503 SlowDown");
  await expect(remove(r2, "a.json")).rejects.toThrow("503 SlowDown");
});

test("a request that is never answered ends in time, and its connection with it", async () => {
  onData = () => {};
  await expect(put(bad, "a.json", "x".repeat(1e6), "", 200)).rejects.toThrow(
    "timed out",
  );
  await expect(get(bad, "current.json", 200)).rejects.toThrow("timed out");
  await expect(remove(bad, "a.json", 200)).rejects.toThrow("timed out");
  await Bun.sleep(50);
  expect(closed).toBe(3);
});

test("an answer that stops halfway is an error, not an empty bucket", async () => {
  const half = "HTTP/1.1 200 OK\r\nContent-Length: 40\r\n\r\n{";
  onData = (s) => s.write(half);
  await expect(get(bad, "current.json", 200)).rejects.toThrow("timed out");
  onData = (s) => s.end(half);
  await expect(get(bad, "current.json", 200)).rejects.toThrow();
  onData = (s) => s.terminate();
  await expect(get(bad, "current.json", 200)).rejects.toThrow();
});

test("a big upload on a slow line has the time it needs", () => {
  expect(patience(0)).toBe(20_000);
  // a release of 3,000 people at 50 KB a second takes 220 s
  expect(patience(11e6)).toBeGreaterThan(220_000);
});
