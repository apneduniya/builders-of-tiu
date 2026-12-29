import { cpSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** A copy of the pipeline with a data folder of its own, to run fetch.ts as the watcher does without touching real data. */
export function copy() {
  const dir = mkdtempSync(join(tmpdir(), "tiu-moved-"));
  const at = (...p: string[]) => join(dir, ...p);
  mkdirSync(at("data", "private"), { recursive: true });
  cpSync(join(import.meta.dir, "..", "src"), at("pipeline", "src"), { recursive: true });
  symlinkSync(join(import.meta.dir, "..", "node_modules"), at("pipeline", "node_modules"));
  cpSync(join(import.meta.dir, "fake-github.ts"), at("pipeline", "fake-github.ts"));
  // Two people on the same made-up GitHub. PUSHED: one repo of each was pushed to. STALE: the list a short fetch reads doesn't
  // say so yet. HANG: questions with this in them are never answered. FAIL: those are answered with an
  // error. LEETCODE: what LeetCode says. What was asked goes to asked.json
  writeFileSync(at("pipeline", "pretend.ts"), `import { FakeGitHub } from "./fake-github";
    const { AT, PUSHED, STALE, HANG, FAIL, LEETCODE } = process.env;
    const people = Object.fromEntries(["ann", "ben"].map((l) => {
      const g = new FakeGitHub(l);
      g.id = "U_" + l;
      for (const [n, ago] of [["one", 3], ["two", 40], ["far", 60]]) g.add(n, ago, 3, 1, Number(AT));
      if (STALE) g.stale = structuredClone(g.repos);
      if (PUSHED) { g.push("one", Date.now() - 1000); g.get("far").owner = "elsewhere"; }
      return [l, g];
    }));
    const sleep = Bun.sleep;
    Bun.sleep = (ms) => sleep(ms / 100); // the waits of a check
    globalThis.fetch = (async (u, i) => {
      if (String(u).includes("leetcode.com")) return Response.json(LEETCODE ? JSON.parse(LEETCODE) : { data: { matchedUser: null } });
      if (FAIL && String(i?.body).includes(FAIL)) return Response.json({ data: null, errors: [{ message: "something went wrong" }] });
      if (HANG && String(i?.body).includes(HANG)) { console.log("hanging"); await new Promise((r) => setTimeout(r, 600_000)); }
      const l = ["ann", "ben"].find((x) => (String(u) + String(i?.body)).includes(x)) ?? "ann";
      return people[l].fetch(u, i);
    });
    process.on("exit", () => require("node:fs").writeFileSync("asked.json", JSON.stringify(Object.fromEntries(Object.entries(people).map(([l, g]) => [l, g.asked.counted.sort()])))));`);
  writeFileSync(at("data", "private", "candidates.json"), JSON.stringify([{ github: "ann", sources: [] }, { github: "ben", sources: [] }]));
  const AT = String(Date.now());
  const start = (env: Record<string, string>) => Bun.spawn(["bun", "--preload", "./pretend.ts", "src/fetch.ts"], { cwd: at("pipeline"), env: { ...process.env, GITHUB_TOKEN: "x", FETCH_ALL: "1", MOVED: "", ONLY: "", AT, ...env }, stdout: "pipe", stderr: "pipe" });
  const people = () => readFileSync(at("data", "private", "people.json"), "utf8");
  const state = at("data", "cache", "short-fetch.json");
  const short = () => JSON.parse(readFileSync(state, "utf8"));
  /** As after some days: the next short fetch isn't one that is checked. */
  const unchecked = () => writeFileSync(state, JSON.stringify({ ...short(), since: "2026-12-01T00:00:00.000Z", fetches: 1001 }));
  return { dir, at, start, people, short, unchecked, state, asked: () => JSON.parse(readFileSync(at("pipeline", "asked.json"), "utf8")) };
}
