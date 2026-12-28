#!/usr/bin/env bun
/**
 * Reads your own change against the house rules (AGENTS.md) and lists what breaks one, or what someone should look at
 * twice. Only added lines count, so an old fault is not yours to fix. `bun run house [base]`; base is where your branch
 * left origin/main. Exits with 1 when a rule is broken; a question alone is 0.
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const git = (...args: string[]) =>
  spawnSync("git", args, { encoding: "utf8", maxBuffer: 64e6 }).stdout;
process.chdir(git("rev-parse", "--show-toplevel").trim());
// As Claude Code's Stop hook (.claude/settings.json): speaks only when a rule is broken, and only once
const hook = process.argv.includes("--hook");
if (hook && JSON.parse((await Bun.stdin.text()) || "{}").stop_hook_active)
  process.exit(0);
const base =
  process.argv.slice(2).find((x) => !x.startsWith("--")) ??
  (git("merge-base", "HEAD", "origin/main").trim() || "HEAD");

type Line = { file: string; n: number; text: string };
const added: Line[] = [];
const read = (diff: string) => {
  let file = "";
  let n = 0;
  for (const l of diff.split("\n")) {
    if (l.startsWith("+++ ")) file = l.slice(6);
    else if (l.startsWith("@@")) n = Number(/\+(\d+)/.exec(l)?.[1]) - 1;
    else if (l.startsWith("+")) added.push({ file, n: ++n, text: l.slice(1) });
    else if (l.startsWith(" ")) n++;
  }
};
read(git("diff", "-U0", base, "--", "web/src", "README.md"));
for (const f of git("ls-files", "-o", "--exclude-standard", "web/src")
  .split("\n")
  .filter(Boolean))
  read(git("diff", "--no-index", "-U0", "/dev/null", f));

const code = added.filter(
  (l) =>
    !/^\s*(\/\/|\*|\/\*|\{\/\*)/.test(l.text) &&
    !/\.test\.|opengraph|components\/detent/.test(l.file),
);
const broken: string[] = [];
const ask: string[] = [];
/** the same thing in other places, which a change to one of them tends to miss */
const kin: string[] = [];
const say = (to: string[], l: Line, why: string) =>
  to.push(`${l.file}:${l.n}  ${why}\n    ${l.text.trim().slice(0, 140)}`);

/** colours by name that are not greys, for a palette carried over from somewhere else */
const COLOUR =
  /(?<!href="|&|\w)#(?:[\da-f]{8}|[\da-f]{6}|[\da-f]{3,4})\b|(?<=[:"'(,]\s*)(?:purple|violet|indigo|magenta|orange|teal|cyan|pink|crimson|gold)(?=\s*[;"'),])/gi;
const seen = new Set<string>();

for (const l of code) {
  const t = l.text;
  if (/^web\/src\/.*\.(css|tsx?)$/.test(l.file))
    for (const [c] of t.matchAll(COLOUR)) {
      const known =
        seen.has(c.toLowerCase()) ||
        git("grep", "-liwF", "-e", c, base, "--", "web/src/*.css");
      seen.add(c.toLowerCase());
      if (!known)
        say(
          ask,
          l,
          `${c} is not one of our colours: use a --px-* token, also in a 1:1 copy, unless the request named this colour`,
        );
    }
  if (
    /rounded-full|border-radius:\s*(50%|9{3,}px|100%)|<(circle|ellipse)\b/.test(
      t,
    )
  )
    say(
      broken,
      l,
      "a circle: shapes here are square, photos are rounded squares",
    );
  if (
    /from "lucide-react"/.test(t) ||
    /\bd="[^"]*[CcSsQqAa]\s*-?[\d.]/.test(t) ||
    /strokeLine(cap|join)="round"/.test(t)
  )
    say(
      broken,
      l,
      "an icon from outside: draw it on the pixel grid (web/src/components/pixel/)",
    );
  if (
    /\bbehind (#|you|the)|\bbottom \d|topPct\(|from the bottom/i.test(t) &&
    !/app\/u\//.test(l.file)
  )
    say(broken, l, "says how far behind someone is on a page people share");
  if (
    /\b(it can be|depends on you|won.t make you|not worth|isn.t enough|teaches? (little|nothing))\b/i.test(
      t,
    )
  )
    say(broken, l, "reads as a verdict on the university");
  if (/<button|role="button"|<PxButton/.test(t))
    say(ask, l, "a new control: was it asked for?");
}
// tags can span lines, so links are read from the files as they are now
for (const f of new Set(
  code.filter((l) => l.file.endsWith(".tsx")).map((l) => l.file),
)) {
  const src = await Bun.file(f).text();
  const mine = new Set(code.filter((l) => l.file === f).map((l) => l.n));
  for (const m of src.matchAll(/<a\b[^>]*?href=["{][^>]*?https?:\/\/[^>]*>/g)) {
    const n = src.slice(0, m.index).split("\n").length;
    const lines = m[0].split("\n").map((_, i) => n + i);
    if (lines.some((x) => mine.has(x)) && !/_blank/.test(m[0]))
      say(
        broken,
        { file: f, n, text: m[0].replace(/\s+/g, " ") },
        'a link to another site without target="_blank"',
      );
  }
  for (const m of src.matchAll(/<Avatar\b[^>]*>/g)) {
    const n = src.slice(0, m.index).split("\n").length;
    if (!mine.has(n) || /rounded-|px-av/.test(m[0])) continue; // px-av: the boards' own rounded square
    if (
      /rounded-full/.test(
        await Bun.file("web/src/components/site/avatar.tsx").text(),
      )
    )
      say(
        broken,
        { file: f, n, text: m[0].replace(/\s+/g, " ") },
        "a round photo: <Avatar> is a circle by default here. Make its default a rounded square (28%), so every photo matches",
      );
  }
  // sentences between tags, eight words or more
  for (const m of src.matchAll(/>([^<>{}]*[a-z][^<>{}]*)</gi)) {
    const text = m[1].replace(/\s+/g, " ").trim();
    const n = src.slice(0, m.index).split("\n").length;
    const lines = m[1].split("\n").map((_, i) => n + i);
    if (
      text.split(" ").length >= 8 &&
      !/[=;"]|=>|\/\//.test(text) &&
      lines.some((x) => mine.has(x))
    )
      say(
        ask,
        { file: f, n, text },
        "a new sentence: could the page show it, or already say it elsewhere?",
      );
  }
}
// The same thing in other places. Two kinds come back again and again: a person's name in a list, and a control you press.
const places = (pattern: string) =>
  git("grep", "-lE", pattern, "--", "web/src/*.tsx")
    .split("\n")
    .filter((f) => f && !/opengraph|\.test\.|\/detent\//.test(f));
const names = places(
  "href=\\{`/u/\\$\\{[a-z.]+\\}`\\}|px-fd-who|<Hi text=\\{p\\.name",
);
for (const f of names) {
  const before = git("show", `${base}:${f}`);
  const now = readFileSync(f, "utf8");
  const parts = new Set(
    code
      .filter((l) => l.file === f)
      .flatMap((l) => [...l.text.matchAll(/<([A-Z]\w+)/g)].map((m) => m[1])),
  );
  for (const part of parts) {
    if (!/Tick|Emblem|Level|Mark|Badge|Avatar|Flag|Icon/.test(part)) continue;
    if (now.split(`<${part}`).length <= before.split(`<${part}`).length)
      continue;
    const others = names.filter(
      (o) => o !== f && !code.some((l) => l.file === o),
    );
    if (others.length)
      kin.push(
        `<${part}> is new beside a person in ${f}. People also show in:\n    ${others.join("\n    ")}\n    Do those need it too (one shared component)? If not, say in your reply why they differ.`,
      );
  }
}
const control =
  /\.(px-btn|px-chip|px-tabs|px-switch|px-seg|px-pill|px-find|acct)\b/;
const css = git("ls-files", "web/src/*.css").split("\n").filter(Boolean);
const shapes = css.flatMap((f) => {
  const text = readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, (c) =>
    c.replace(/[^\n]/g, " "),
  );
  return [...text.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter((m) => control.test(m[1]) && /border-radius:/.test(m[2]))
    .map((m) => {
      const n = text.slice(0, m.index + m[1].length).split("\n").length;
      const lines = m[2].split("\n").length;
      return {
        file: f,
        n,
        selector: m[1].trim().replace(/\s+/g, " ").slice(0, 80),
        radius: /border-radius:\s*([^;]+)/.exec(m[2])?.[1] ?? "",
        mine: code.some(
          (l) =>
            l.file === f &&
            l.n >= n &&
            l.n < n + lines &&
            /border-radius/.test(l.text),
        ),
      };
    });
});
const mine = shapes.filter((x) => x.mine);
const rest = shapes.filter(
  (x) => !x.mine && !mine.some((m) => m.radius === x.radius),
);
if (mine.length && rest.length)
  kin.push(
    `You gave ${mine[0].selector} a corner of ${mine[0].radius}. These controls still have another:\n    ${rest
      .slice(0, 14)
      .map((r) => `${r.file}:${r.n}  ${r.selector} (${r.radius})`)
      .join(
        "\n    ",
      )}\n    Change them too, or say in your reply why they differ.`,
  );
const signed = /co-authored-by: *claude|generated with \[?claude/i.exec(
  git("log", "--format=%B", `${base}..HEAD`),
)?.[0];
if (signed)
  broken.push(
    `a commit message carries "${signed}": take it out (git commit --amend)`,
  );

const list = (mark: string, of: string[]) =>
  of.map((x) => `  ${mark} ${x}`).join("\n");
if (hook) {
  if (!broken.length && !kin.length) process.exit(0);
  console.error(
    [
      broken.length &&
        `Your change breaks a house rule (AGENTS.md). Fix it, or say in your reply why it is right here:\n${list("✗", broken)}`,
      kin.length &&
        `Before you finish, look at the same thing in other places:\n${list("?", kin)}`,
    ]
      .filter(Boolean)
      .join("\n"),
  );
  process.exit(2);
}
if (broken.length)
  console.log(`Breaks a house rule (AGENTS.md):\n${list("✗", broken)}`);
if (kin.length + ask.length)
  console.log(`Look again:\n${list("?", [...kin, ...ask])}`);
if (!broken.length && !kin.length && !ask.length)
  console.log("Nothing here breaks a house rule.");
process.exit(broken.length ? 1 : 0);
