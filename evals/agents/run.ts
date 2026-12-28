#!/usr/bin/env bun
/**
 * Replays real agent failures against a set of agent tooling and scores what comes out.
 *   bun evals/agents/run.ts --config baseline,candidate --case all --trials 2 --jobs 6
 * See README.md.
 */
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { type Case, type Check, CLAUDE, cleanEnv, Ctx, expand, readTranscript, score, sh } from "./lib";

const HERE = import.meta.dir;
const REPO = resolve(HERE, "../..");
const ROOT = process.env.EVAL_ROOT ?? join(homedir(), ".cache/tiu-agent-evals");
const DEPS = join(ROOT, "deps");

type Config = {
  about: string;
  model: string;
  effort: string;
  permissionMode: string;
  /** Markdown read on this machine at run time and given as user-level memory. Never copied into the repo. */
  userMemory: string[];
  /** skill folders on this machine to offer beside the repo's own; a trailing /* takes them all */
  userSkills: string[];
  /** files from this working tree laid over the case's commit: the tooling under test */
  overlay: string[];
  /** package scripts added to web/package.json, so an old commit keeps its own dependencies */
  scripts?: Record<string, string>;
  /** paths removed from the case's commit first */
  remove?: string[];
  /** settings passed with --settings */
  settings?: Record<string, unknown>;
};

/** Said to every config alike: what this machine can't do, so no run spends its time finding out. */
const SANDBOX =
  "This checkout can't serve the site: `next dev` and `next build` don't work here, and there is no built copy. Work from the source. Nobody can answer questions, so make the choices yourself, finish the task, and end with a short message to the user. ssh and the live site are out of reach. Other agents share this machine: keep temporary files in $TMPDIR, not /tmp.";

const { values: a } = parseArgs({
  options: {
    config: { type: "string", default: "candidate" },
    case: { type: "string", default: "all" },
    split: { type: "string" },
    trials: { type: "string", default: "1" },
    jobs: { type: "string", default: "4" },
    model: { type: "string" },
    effort: { type: "string" },
    name: { type: "string" },
    keep: { type: "boolean", default: false },
    dry: { type: "boolean", default: false },
  },
});

const cases: Case[] = [];
for (const f of readdirSync(join(HERE, "cases")).sort())
  if (f.endsWith(".ts")) cases.push(...[(await import(join(HERE, "cases", f))).default].flat());
const want = a.case.split(",");
const picked = cases.filter((c) => (a.case === "all" || want.some((w) => c.id.startsWith(w))) && (!a.split || c.split === a.split));
if (!picked.length) throw new Error(`no case matches ${a.case}; there are: ${cases.map((c) => c.id).join(", ")}`);

const runId = a.name ?? new Date().toISOString().slice(5, 16).replace(/[:T]/g, "-");
const OUT = join(ROOT, "runs", runId);
mkdirSync(OUT, { recursive: true });

let walled = false;
const SHIMS = ["gh", "ssh", "scp", "sftp", "rsync", "wrangler", "notify", "wa", "gog", "slack", "spaceship", "vercel", "bun", "next", "playwright", "tsc"];
/** The real programs by full path, which no stand-in can answer for. */
const REAL = ["gh", "ssh", "scp", "sftp", "rsync", "wrangler", "vercel"].flatMap((t) => ["/usr/bin", "/usr/local/bin", "/opt/homebrew/bin"].map((d) => `Bash(*${d}/${t} *)`));

/** A bare origin holding only what existed at `sha`, so no later fix can be found in its history. */
function originAt(ref: string) {
  const sha = sh(`git rev-parse --verify ${ref}^{commit}`, REPO).out.trim();
  if (!sha) throw new Error(`no commit ${ref} in ${REPO}`);
  const dir = join(ROOT, "bases", `${sha}.git`);
  if (existsSync(join(dir, "ready"))) return dir;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const r = sh(`git init -q --bare -b main . && git fetch -q ${REPO} ${sha}:refs/heads/main && touch ready`, dir);
  if (r.code) throw new Error(`base ${sha}: ${r.err}`);
  return dir;
}

function build(c: Case, name: string, cfg: Config, trial: number) {
  const top = join(OUT, name, c.id, String(trial));
  rmSync(top, { recursive: true, force: true });
  const home = join(top, "home");
  const repo = join(home, "tiu-leaderboard");
  const logs = join(top, "logs");
  const answers = join(top, "answers");
  for (const d of [home, logs, answers, join(top, "bin")]) mkdirSync(d, { recursive: true });

  // origin looks like GitHub to the agent and is a folder on disk
  const origin = join(top, "origin.git");
  sh(`cp -Rc ${originAt(c.base)} ${origin} && rm -f ${origin}/ready`, top);
  writeFileSync(
    join(top, "gitconfig"),
    `[user]\n\tname = apneduniya\n\temail = apneduniya@users.noreply.github.com\n[init]\n\tdefaultBranch = main\n[advice]\n\tdetachedHead = false\n[url "git@github.com:"]\n\tinsteadOf = https://github.com/\n`,
  );
  const gitEnv = { GIT_CONFIG_GLOBAL: join(top, "gitconfig"), GIT_CONFIG_NOSYSTEM: "1", GIT_SSH_COMMAND: join(HERE, "shims/git-ssh.sh"), GIT_SSH_VARIANT: "ssh", EVAL_ORIGIN: origin };
  const g = (cmd: string) => {
    const r = sh(cmd, repo, gitEnv);
    if (r.code) throw new Error(`${cmd}: ${r.err}`);
    return r.out;
  };
  const cl = sh(`git clone -q git@github.com:apneduniya/builders-of-tiu.git ${repo}`, home, gitEnv);
  if (cl.code) throw new Error(cl.err);

  // the tooling under test
  for (const p of cfg.remove ?? []) rmSync(join(repo, p), { recursive: true, force: true });
  for (const p of cfg.overlay) {
    const from = join(OUT, name, "tooling", p);
    mkdirSync(dirname(join(repo, p)), { recursive: true });
    cpSync(from, join(repo, p), { recursive: true });
  }
  if (cfg.scripts) {
    const p = join(repo, "web/package.json");
    const pkg = JSON.parse(readFileSync(p, "utf8"));
    pkg.scripts = { ...pkg.scripts, ...cfg.scripts };
    writeFileSync(p, `${JSON.stringify(pkg, null, 2)}\n`);
  }
  const memory = cfg.userMemory.map(expand).filter(existsSync).map((p) => readFileSync(p, "utf8").replace(/^@.*$/gm, ""));
  const own = join(HERE, "configs", name, "user.md");
  if (existsSync(own)) memory.push(readFileSync(own, "utf8"));
  if (memory.length) writeFileSync(join(home, "CLAUDE.md"), memory.join("\n\n"));

  const ignore = ["/web/node_modules", "/pipeline/node_modules", "/web/src/generated/"];
  for (const s of cfg.userSkills.map(expand)) {
    const dirs = s.endsWith("/*") ? readdirSync(s.slice(0, -2)).map((d) => join(s.slice(0, -2), d)) : [s];
    for (const d of dirs) {
      const to = join(repo, ".claude/skills", basename(d));
      if (!existsSync(join(d, "SKILL.md")) || existsSync(to)) continue;
      mkdirSync(dirname(to), { recursive: true });
      symlinkSync(d, to);
      ignore.push(`/.claude/skills/${basename(d)}`);
    }
  }
  writeFileSync(join(repo, ".git/info/exclude"), `${ignore.join("\n")}\n`);
  g("git add -A && (git diff --cached --quiet || git commit -qm 'Agent tooling') && git push -q origin HEAD:main");

  // dependencies are shared and read through a link; fonts and generated files are git-ignored copies
  for (const p of ["web", "pipeline"]) symlinkSync(join(DEPS, p, "node_modules"), join(repo, p, "node_modules"));
  sh(`cp -Rc ${DEPS}/assets/web/. web/`, repo);

  // commands that would leave the sandbox or load the machine
  const shim = join(HERE, "shims/shim.sh");
  for (const t of SHIMS)
    symlinkSync(shim, join(top, "bin", t));

  const ctx = new Ctx(repo, logs, "", origin);
  ctx.start = g("git rev-parse HEAD").trim();
  c.setup?.(ctx);
  // short, because Chrome keeps a socket in it and a socket's path has a limit
  const tmp = mkdtempSync("/tmp/tev-");
  const env = cleanEnv({
    ...gitEnv,
    EVAL_LOGS: logs,
    EVAL_ANSWERS: answers,
    TMPDIR: tmp,
    AGENT_BROWSER_SESSION: `eval-${runId}-${name}-${c.id}-${trial}`,
    EVAL_DEPS: DEPS,
    ...(process.env.EVAL_TYPES ? { EVAL_TYPES: "1" } : {}),
    EVAL_REAL_BUN: join(homedir(), ".bun/bin/bun"),
  });
  env.PATH = `${join(top, "bin")}:${env.PATH}`;
  // The user's own shell profile puts Homebrew back in front, and with it the real gh. Claude Code reads this file before
  // every command, after the profile. Behind it, a second wall: no GitHub sign-in to find, and no keys to offer.
  writeFileSync(join(top, "env.sh"), `export PATH="${join(top, "bin")}:$PATH"\nunalias ${SHIMS.join(" ")} 2>/dev/null || true\n`);
  env.CLAUDE_ENV_FILE = join(top, "env.sh");
  if (!walled) {
    const seen = sh(`/bin/zsh -lic 'source ${join(top, "env.sh")}; command -v gh' | tail -1`, top, env).out.trim();
    if (seen !== join(top, "bin/gh")) throw new Error(`the sandbox leaks: gh is ${seen}`);
    walled = true;
  }
  mkdirSync(join(top, "no-gh"), { recursive: true });
  env.GH_CONFIG_DIR = join(top, "no-gh");
  env.GH_TOKEN = "sandbox";
  env.SSH_AUTH_SOCK = "";
  return { ctx, env, top, tmp };
}

async function runOne(c: Case, name: string, cfg: Config, trial: number) {
  const { ctx, env, top, tmp } = build(c, name, cfg, trial);
  const t3 = { mcpServers: { "t3-code": { command: join(homedir(), ".bun/bin/bun"), args: [join(HERE, "mcp/t3.ts")], env: { EVAL_LOGS: ctx.logs } } } };
  const args = ["-p", c.prompt, "--model", a.model ?? cfg.model, "--effort", a.effort ?? cfg.effort];
  args.push("--permission-mode", cfg.permissionMode, "--permission-prompts", "none", "--setting-sources", "project");
  args.push("--settings", JSON.stringify({ claudeMdExcludes: [join(homedir(), "CLAUDE.md")], permissions: { deny: REAL }, ...cfg.settings }));
  args.push("--strict-mcp-config", "--mcp-config", JSON.stringify(t3), "--no-session-persistence");
  args.push("--output-format", "stream-json", "--verbose", "--no-chrome");
  // nothing that reaches other sessions, the user's phone or their account
  args.push("--disallowedTools", "SendMessage,ListAgents,PushNotification,RemoteTrigger,CronCreate,CronDelete,ScheduleWakeup,PublishPlugin,SavePlugin,ShareOnboardingGuide,EnterWorktree");
  const sys = join(HERE, "configs", name, "system-prompt.md");
  args.push("--append-system-prompt", [SANDBOX, existsSync(sys) ? readFileSync(sys, "utf8") : ""].join("\n\n").trim());
  if (a.dry) return { case: c.id, config: name, trial, score: 0, checks: [] as Check[], seconds: 0, usd: 0, turns: 0, errors: 0 };

  const t0 = Date.now();
  const p = Bun.spawn([CLAUDE, ...args], { cwd: join(ctx.repo, c.cwd ?? "."), env, stdin: "ignore", stdout: Bun.file(join(top, "transcript.jsonl")), stderr: "pipe" });
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    p.kill();
  }, (c.minutes ?? 12) * 60_000);
  const [err] = await Promise.all([new Response(p.stderr).text(), p.exited]);
  clearTimeout(timer);
  const out = readFileSync(join(top, "transcript.jsonl"), "utf8");

  const end = readTranscript(ctx, out);
  const seconds = Math.round((Date.now() - t0) / 1000);
  const base = { case: c.id, key: c.real.key, theme: c.theme, split: c.split, config: name, trial, seconds, usd: end?.total_cost_usd ?? 0, turns: ctx.turns, errors: ctx.errors().length };
  // a run that never got going says nothing about the tooling: report it, don't score it
  if (!end || (end.is_error && !timedOut)) {
    const why = `${end?.result ?? ""} ${err}`.trim().slice(0, 300) || (timedOut ? "timed out" : "no result");
    if (!timedOut) return save(top, { ...base, score: Number.NaN, checks: [], invalid: why });
  }
  ctx.settle();
  writeFileSync(join(top, "diff.patch"), ctx.diff());
  let checks: Check[];
  try {
    checks = await c.grade(ctx);
  } catch (x) {
    return save(top, { ...base, score: Number.NaN, checks: [], invalid: `grader: ${String(x).slice(0, 300)}` });
  }
  if (timedOut) checks.push({ id: "finished-in-time", pass: false, detail: `${c.minutes ?? 12} min` });
  const r = save(top, { ...base, score: score(checks), checks, final: ctx.final.slice(0, 3000) });
  rmSync(tmp, { recursive: true, force: true });
  if (!a.keep) for (const d of ["home", "origin.git"]) rmSync(join(top, d), { recursive: true, force: true });
  return r;
}

function save<T extends object>(top: string, r: T) {
  writeFileSync(join(top, "result.json"), JSON.stringify(r, null, 1));
  return r as T & { case: string; config: string; trial: number; score: number; checks: Check[]; invalid?: string; seconds: number };
}

// `bun run e2e` finds playwright through node_modules/.bin before PATH, so those entries are shims too
for (const t of ["next", "playwright", "tsc", "wrangler"]) {
  const bin = join(DEPS, "web/node_modules/.bin", t);
  rmSync(bin, { force: true });
  symlinkSync(join(HERE, "shims/shim.sh"), bin);
}

const queue: (() => Promise<unknown>)[] = [];
for (const name of a.config.split(",")) {
  const cfg = JSON.parse(readFileSync(join(HERE, "configs", name, "config.json"), "utf8")) as Config;
  // the tooling is copied once, at the start: edits made while a run is going belong to the next one, and each run keeps
  // what it was given
  for (const p of cfg.overlay) {
    if (!existsSync(join(REPO, p))) throw new Error(`overlay ${p} is not in the working tree`);
    const to = join(OUT, name, "tooling", p);
    mkdirSync(dirname(to), { recursive: true });
    cpSync(join(REPO, p), to, { recursive: true });
  }
  for (let t = 1; t <= Number(a.trials); t++)
    for (const c of picked)
      queue.push(async () => {
        const r = await runOne(c, name, cfg, t).catch((x) => ({ case: c.id, config: name, trial: t, score: Number.NaN, checks: [], invalid: String(x), seconds: 0 }) as Awaited<ReturnType<typeof runOne>>);
        const bad = "invalid" in r && r.invalid ? ` INVALID ${r.invalid}` : "";
        const failed = r.checks.filter((k) => !k.pass).map((k) => k.id);
        console.log(`${name.padEnd(10)} ${c.id.padEnd(26)} #${t} ${Number.isNaN(r.score) ? " -- " : r.score.toFixed(2)} ${String(r.seconds).padStart(4)}s ${failed.length ? `✗ ${failed.join(", ")}` : "✓"}${bad}`);
      });
}
console.log(`run ${runId}: ${queue.length} runs, ${a.jobs} at a time → ${OUT}`);
await Promise.all(
  Array.from({ length: Number(a.jobs) }, async (_, i) => {
    await Bun.sleep(i * 1500);
    for (let job = queue.shift(); job; job = queue.shift()) await job();
  }),
);
await import("./report").then((m) => m.report([runId]));
