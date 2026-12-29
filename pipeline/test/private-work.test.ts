import { afterEach, beforeEach, expect, spyOn, test } from "bun:test";
import { generateKeyPairSync } from "node:crypto";
import type { ClaimsFile } from "../src/claims";
import { collect } from "../src/private-work";

// Weeks of private work, from a made-up GitHub that lists `repos` and answers for their weeks with `answer`.
const PEM = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs8", format: "pem" }) as string;
const claims = { exportedAt: "", claims: [{ github_id: "U1", login: "ann", app_installation_id: 7 }] } as unknown as ClaimsFile;
const real = { fetch: globalThis.fetch, sleep: Bun.sleep };
const week = Math.floor(Date.now() / 1000) - 14 * 86_400;
const worked = () => Response.json([{ author: { node_id: "U1" }, weeks: [{ w: week, a: 90, d: 5, c: 3 }] }]);
let repos: { name: string; private: boolean }[];
let answer: (name: string) => Response;
let slept: number;
let asked: string[];
let quiet: ReturnType<typeof spyOn>;

beforeEach(() => {
  slept = 0;
  asked = [];
  quiet = spyOn(console, "error").mockImplementation(() => {});
  Bun.sleep = (async (ms: number) => void (slept += ms)) as typeof Bun.sleep;
  globalThis.fetch = (async (u: URL) => {
    if (u.pathname.endsWith("/access_tokens")) return Response.json({ token: "t" });
    if (u.pathname === "/installation/repositories") {
      const from = (Number(u.searchParams.get("page") ?? 1) - 1) * 100;
      return Response.json({ total_count: repos.length, repositories: repos.slice(from, from + 100).map((r) => ({ ...r, fork: false, owner: { login: "ann", node_id: "U1" } })) });
    }
    const name = u.pathname.split("/")[3]!;
    asked.push(name);
    return answer(name);
  }) as unknown as typeof fetch;
});
afterEach(() => {
  globalThis.fetch = real.fetch;
  Bun.sleep = real.sleep;
  quiet.mockRestore();
});
const run = () => collect(claims, "1", PEM);

test("private repos past the first hundred count too", async () => {
  repos = [...Array.from({ length: 100 }, (_, i) => ({ name: `open${i}`, private: false })), { name: "late", private: true }];
  answer = worked;
  expect((await run()).U1).toMatchObject({ repos: 1, weeks: [new Date(week * 1000).toISOString().slice(0, 10)] });
});

test("an empty repo is asked about once, without waiting", async () => {
  repos = [{ name: "empty", private: true }, { name: "full", private: true }];
  answer = (n) => (n === "empty" ? new Response(null, { status: 204 }) : worked());
  expect((await run()).U1!.weeks).toHaveLength(1);
  expect([asked, slept]).toEqual([["empty", "full"], 0]);
});

test("while GitHub is still counting there is no answer, so the last good weeks are kept", async () => {
  repos = [{ name: "busy", private: true }];
  answer = () => Response.json({}, { status: 202 });
  expect(await run()).toEqual({});
  expect([asked.length, slept]).toEqual([4, 18_000]);
});
