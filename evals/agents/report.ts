#!/usr/bin/env bun
/** Prints a table for one or more runs: bun evals/agents/report.ts <run> [<run>…] */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const ROOT = join(process.env.EVAL_ROOT ?? join(homedir(), ".cache/tiu-agent-evals"), "runs");
type R = { key?: string | string[]; case: string; split: string; config: string; score: number | null; invalid?: string; seconds: number; usd: number; errors: number; checks: { id: string; pass: boolean }[] };

const keys = new Map<string, string | string[]>();
for (const f of readdirSync(join(import.meta.dir, "cases")))
  if (f.endsWith(".ts")) for (const c of [(await import(join(import.meta.dir, "cases", f))).default].flat()) keys.set(c.id, c.real.key);

export function load(runs: string[]) {
  const all: R[] = [];
  for (const run of runs)
    for (const cfg of readdirSync(join(ROOT, run)))
      for (const c of readdirSync(join(ROOT, run, cfg)).filter((d) => d !== "tooling"))
        for (const t of readdirSync(join(ROOT, run, cfg, c))) {
          const f = join(ROOT, run, cfg, c, t, "result.json");
          if (existsSync(f)) all.push({ ...JSON.parse(readFileSync(f, "utf8")), key: keys.get(c) });
        }
  return all;
}
/** did the mistake itself come back in this run? */
export const failed = (r: R) => [r.key ?? []].flat().some((id) => !r.checks.find((k) => k.id === id)?.pass);
const mean = (n: number[]) => (n.length ? n.reduce((a, b) => a + b, 0) / n.length : Number.NaN);
const pct = (n: number) => (Number.isNaN(n) ? "–" : `${Math.round(n * 100)}%`);

export function report(runs: string[]) {
  const all = load(runs);
  const ok = all.filter((r) => !r.invalid && r.score !== null);
  const configs = [...new Set(all.map((r) => r.config))].sort();
  const row = (label: string, rs: R[]) =>
    `| ${label} | ${configs.map((c) => { const x = rs.filter((r) => r.config === c); return `${pct(mean(x.map((r) => r.score as number)))} (n=${x.length})`; }).join(" | ")} |`;
  console.log(`\n| case | ${configs.join(" | ")} |\n|---|${configs.map(() => "---|").join("")}`);
  for (const id of [...new Set(all.map((r) => r.case))].sort()) console.log(row(id, ok.filter((r) => r.case === id)));
  // each case counts once, however many trials it had
  const byCase = (split?: string) =>
    configs.map((c) => pct(mean([...new Set(ok.map((r) => r.case))].map((id) => mean(ok.filter((r) => r.case === id && r.config === c && (!split || r.split === split)).map((r) => r.score as number))).filter((n) => !Number.isNaN(n)))));
  console.log(`| **replay** | ${byCase("replay").join(" | ")} |\n| **held out** | ${byCase("heldout").join(" | ")} |\n| **all** | ${byCase().join(" | ")} |`);
  for (const c of configs) {
    const x = ok.filter((r) => r.config === c);
    console.log(`${c}: ${x.length} scored, ${all.filter((r) => r.config === c && r.invalid).length} invalid, median ${x.map((r) => r.seconds).sort((p, q) => p - q)[x.length >> 1]}s, ${mean(x.map((r) => r.errors)).toFixed(1)} failed tool calls a run`);
    // the failure itself: how many cases (not runs) still show it at least half the time
    const keyed = x.filter((r) => r.key);
    const ids = [...new Set(keyed.map((r) => r.case))];
    const back = ids.filter((id) => mean(keyed.filter((r) => r.case === id).map((r) => (failed(r) ? 1 : 0))) >= 0.5);
    console.log(`   the real failure came back in ${back.length} of ${ids.length} cases${back.length ? `: ${back.join(", ")}` : ""}`);
    const f = new Map<string, number>();
    for (const r of x) for (const k of r.checks) if (!k.pass) f.set(`${r.case}/${k.id}`, (f.get(`${r.case}/${k.id}`) ?? 0) + 1);
    for (const [k, n] of [...f].sort((p, q) => q[1] - p[1]).slice(0, 40)) console.log(`   ${n}× ${k}`);
  }
}
if (import.meta.main) report(process.argv.slice(2));
