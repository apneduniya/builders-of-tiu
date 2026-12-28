#!/usr/bin/env bun
/**
 * Proves the graders before any tokens are spent: the check that stands for a real failure must fail on the commit the
 * user complained about and pass on the one they accepted. No agent runs.  bun evals/agents/verify.ts [case-prefix]
 */
import { mkdirSync, readdirSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { type Case, Ctx, sh } from "./lib";

const REPO = resolve(import.meta.dir, "../..");
const ROOT = process.env.EVAL_ROOT ?? join(homedir(), ".cache/tiu-agent-evals");
const cases: Case[] = [];
for (const f of readdirSync(join(import.meta.dir, "cases")).sort())
  if (f.endsWith(".ts"))
    cases.push(
      ...[(await import(join(import.meta.dir, "cases", f))).default].flat(),
    );

process.env.EVAL_SKIP_LINT = "1"; // only the check that stands for the failure is read here
let wrong = 0;
await Promise.all(
  cases
    .filter(
      (c) =>
        (c.real.bad || c.real.good) &&
        (process.argv[2] ?? "").split(",").some((p) => c.id.startsWith(p)),
    )
    .map(async (c) => {
      try {
        const at = async (ref: string) => {
          const top = join(ROOT, "verify", `${c.id}-${ref}`);
          rmSync(top, { recursive: true, force: true });
          mkdirSync(join(top, "logs"), { recursive: true });
          const repo = join(top, "repo");
          const r = sh(
            `git clone -qsn --sparse ${REPO} repo && cd repo && git sparse-checkout set web/src web/server web/functions docs design && git checkout -q ${ref}`,
            top,
          );
          if (r.code) throw new Error(r.err);
          const checks = await c.grade(
            new Ctx(
              repo,
              join(top, "logs"),
              sh(`git rev-parse ${c.base}`, REPO).out.trim(),
            ),
          );
          rmSync(top, { recursive: true, force: true });
          const ks = [c.real.key]
            .flat()
            .map((id) => checks.find((x) => x.id === id));
          if (ks.some((k) => !k))
            throw new Error(`${c.id} has no check ${c.real.key}`);
          return ks.find((k) => !k?.pass) ?? ks[0];
        };
        const say = (
          ref: string | undefined,
          want: boolean,
          k?: { pass: boolean; detail?: string },
        ) => {
          if (!k) return want ? "no accepted commit" : "never committed";
          const ok = k.pass === want;
          if (!ok) wrong++;
          return `${ref} ${k.pass ? "passes" : "fails"}${ok ? "" : " ← WRONG"}${!ok || !want ? ` (${(k.detail ?? "").replace(/\s+/g, " ").slice(0, 160)})` : ""}`;
        };
        const bad = c.real.bad ? await at(c.real.bad) : undefined;
        const good = c.real.good ? await at(c.real.good) : undefined;
        console.log(
          `${c.id.padEnd(20)} real failure ${say(c.real.bad, false, bad)}; accepted ${say(c.real.good, true, good)}`,
        );
      } catch (e) {
        wrong++;
        console.log(
          `${c.id.padEnd(20)} NOT CHECKED: ${String(e).slice(0, 300)}`,
        );
      }
    }),
);
if (wrong) process.exit(1);
