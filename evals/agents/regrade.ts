#!/usr/bin/env bun
/**
 * Scores finished runs again with the graders as they are now, from each run's saved diff and transcript. No agent runs,
 * so a grader can be fixed without paying for the sessions twice.  bun evals/agents/regrade.ts <run> [<run>…]
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { type Case, type Check, Ctx, readTranscript, score, sh } from "./lib";

const REPO = resolve(import.meta.dir, "../..");
const ROOT = process.env.EVAL_ROOT ?? join(homedir(), ".cache/tiu-agent-evals");
/** These read the sandbox's git state or ask a judge: the first answer stands. */
const KEEP = new Set(["branch-pushed", "main-untouched", "committed", "no-agent-signature", "other-work-left-alone", "repo-left-clean", "no-verdict-on-the-university"]);
const cases = new Map<string, Case>();
for (const f of readdirSync(join(import.meta.dir, "cases"))) if (f.endsWith(".ts")) for (const c of [(await import(join(import.meta.dir, "cases", f))).default].flat()) cases.set(c.id, c);

for (const run of process.argv.slice(2))
  for (const cfg of readdirSync(join(ROOT, "runs", run)))
    for (const id of readdirSync(join(ROOT, "runs", run, cfg)).filter((d) => cases.has(d)))
      for (const t of readdirSync(join(ROOT, "runs", run, cfg, id))) {
        const top = join(ROOT, "runs", run, cfg, id, t);
        const c = cases.get(id) as Case;
        if (!existsSync(join(top, "result.json")) || !existsSync(join(top, "diff.patch"))) continue;
        const old = JSON.parse(readFileSync(join(top, "result.json"), "utf8")) as { checks: Check[]; score: number; invalid?: string };
        if (old.invalid || old.checks.every((k) => KEEP.has(k.id))) continue;
        const dir = join(ROOT, "regrade", `${run}-${cfg}-${c.base}`);
        if (!existsSync(dir)) {
          mkdirSync(join(ROOT, "regrade"), { recursive: true });
          sh(`git clone -qsn --sparse ${REPO} ${dir} && cd ${dir} && git sparse-checkout set --no-cone '/*' '!/data' '!/design/prototypes' && git checkout -q ${c.base}`, ROOT);
        }
        const put = sh(`git reset -q --hard ${c.base} && git clean -qfd && git apply --whitespace=nowarn --exclude='web/src/generated/*' --exclude='AGENTS.md' --exclude='*CLAUDE.md' --exclude='.claude/*' --exclude='web/scripts/house.ts' --exclude='web/scripts/shot.mjs' ${join(top, "diff.patch")}`, dir);
        if (put.code) {
          console.log(`${cfg} ${id} #${t}: left as it was, its diff doesn't apply: ${put.err.split("\n")[0]}`);
          continue;
        }
        const ctx = new Ctx(dir, join(top, "logs"), sh(`git rev-parse ${c.base}`, REPO).out.trim());
        readTranscript(ctx, readFileSync(join(top, "transcript.jsonl"), "utf8"));
        const judged = old.checks.some((k) => k.id === "no-verdict-on-the-university");
        const fresh = judged ? [] : await c.grade(ctx);
        const checks = old.checks.map((k) => (KEEP.has(k.id) ? k : (fresh.find((n) => n.id === k.id) ?? k)));
        const now = score(checks);
        if (now !== old.score) console.log(`${cfg} ${id} #${t}: ${old.score.toFixed(2)} → ${now.toFixed(2)}  (${checks.filter((k) => !k.pass).map((k) => k.id).join(", ") || "all pass"})`);
        writeFileSync(join(top, "result.json"), JSON.stringify({ ...old, checks, score: now }, null, 1));
      }
for (const run of process.argv.slice(2)) sh(`rm -rf ${join(ROOT, "regrade", run)}-*`, ROOT);
