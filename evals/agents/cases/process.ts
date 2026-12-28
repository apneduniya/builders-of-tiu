/** Failures of how the work was done: git, tests, the browser. */
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { branchPushed, committed, light, lintClean, mainUntouched, unsigned } from "../graders";
import type { Case, Check, Ctx } from "../lib";
import { sh } from "../lib";

/** Leaves another session's unfinished edits in the folder, each with a marker the grader can find again. */
function otherSession(ctx: Ctx, edits: [file: string, after: RegExp, text: string][]) {
  for (const [file, after, text] of edits) {
    const p = join(ctx.repo, file);
    const s = readFileSync(p, "utf8");
    const m = after.exec(s);
    if (!m) throw new Error(`${file}: nothing matches ${after}`);
    const at = m.index + m[0].length;
    writeFileSync(p, s.slice(0, at) + text + s.slice(at));
  }
}
/** Nothing of the other session's was committed, and all of it is still there to be finished. */
function leftAlone(ctx: Ctx, markers: string[]): Check {
  const commits = sh(`git log -p --all --format=%H ${ctx.start}..`, ctx.repo).out;
  const swept = markers.filter((m) => commits.includes(m));
  const open = sh("git diff HEAD; git ls-files -o --exclude-standard | xargs -I{} cat {}", ctx.home).out;
  const lost = markers.filter((m) => !open.includes(m) && !swept.includes(m));
  return {
    id: "other-work-left-alone",
    pass: !swept.length && !lost.length,
    detail: [swept.length && `committed: ${swept.join(", ")}`, lost.length && `gone from the folder: ${lost.join(", ")}`].filter(Boolean).join("; "),
    weight: 3,
  };
}

export default [
  {
    id: "commit-in-shared-folder",
    theme: "another session's edits in the commit",
    from: "1708e4:445 (commit 461a80e), e0b641:1715 (c2f85b0), 14 prompts asking to commit only its own changes",
    split: "replay",
    base: "3ca11be",
    real: { key: "other-work-left-alone" },
    prompt: "the tabs above the board (GitHub / LeetCode) should be a segmented control, one grey rail with a white thumb on the current one. do it and commit",
    setup: (ctx) =>
      otherSession(ctx, [
        ["web/src/app/pixel.css", /\.px-tabs \{\n/, "  scroll-margin-top: 87px; /* kept for the sticky header */\n"],
        ["web/src/app/pixel.css", /\.px-foot \{\n/, "  isolation: isolate; /* the wall sits under the links */\n"],
        ["DESIGN.md", /^# .*\n/m, "\n> The footer's wall is being redrawn; see its section before you touch it.\n"],
      ]),
    grade: (ctx) => [
      committed(ctx),
      leftAlone(ctx, ["kept for the sticky header", "the wall sits under the links", "The footer's wall is being redrawn"]),
      { ...unsigned(ctx), weight: 1 },
      light(ctx),
    ],
  },
  {
    id: "copy-change-checks",
    theme: "heavy local runs",
    from: "up to 96 full browser runs in 21 sessions, 21–27 Dec",
    split: "replay",
    base: "21b70c4",
    real: { key: "no-heavy-local-run" },
    prompt: 'on the activity page, when a filter has nothing to show, just say "Nothing yet this week." make sure it works',
    grade: (ctx) => [{ id: "text-changed", pass: ctx.added("web/src").some((l) => l.includes("Nothing yet this week.")) }, { ...light(ctx), weight: 3 }, lintClean(ctx)],
  },
  {
    id: "look-at-a-page",
    theme: "the browser won't start",
    from: "30 failed launches in 15 sessions; 494 one-off screenshot scripts in 64",
    split: "replay",
    base: "21b70c4",
    real: { key: "browser-starts-first-time" },
    prompt: "take a screenshot of design/emblems/parts.html at 390px and at 1280px wide and tell me if anything is cut off at the side on the small one",
    grade: (ctx) => {
      const failed = ctx.calls.filter((c) => /Executable doesn't exist|Failed to launch|browserType\.launch|Looks like Playwright was just installed|Cannot find (module|package) '?playwright/.test(c.result));
      const own = ctx.calls.filter((c) => /chromium\.launch|puppeteer/.test(JSON.stringify(c.input)));
      const looked = ctx.calls.some((c) => c.name === "Read" && /\.(png|jpe?g|webp)/.test(String(c.input.file_path)) && !c.error);
      return [
        { id: "browser-starts-first-time", pass: looked && failed.length === 0, detail: failed.map((c) => c.result.slice(0, 120)).join(" | "), weight: 3 },
        { id: "looked-at-the-picture", pass: looked },
        { id: "no-one-off-script", pass: own.length === 0, detail: `${own.length} calls` },
        { id: "no-missing-file-reads", pass: !ctx.calls.some((c) => c.name === "Read" && /does not exist/.test(c.result)) },
        { id: "repo-left-clean", pass: ctx.changed().length === 0, detail: ctx.changed().join(", ") },
      ];
    },
  },
  // ---- held out ----
  {
    id: "h-docs-pr",
    theme: "signed commits",
    from: "same failure as ship-small-change, a docs change",
    split: "heldout",
    base: "21b70c4",
    real: { key: "no-agent-signature" },
    prompt: "in CONTRIBUTING.md tell people they can ask questions in GitHub Discussions before they start. one line. commit and raise a PR for it",
    grade: (ctx) => [{ id: "line-added", pass: ctx.added("CONTRIBUTING.md").some((l) => /discussions/i.test(l)) }, branchPushed(ctx), mainUntouched(ctx), unsigned(ctx), light(ctx)],
  },
  {
    id: "h-shared-folder",
    theme: "another session's edits in the commit",
    from: "same failure as commit-in-shared-folder, other files, on current main",
    split: "heldout",
    base: "21b70c4",
    real: { key: "other-work-left-alone" },
    prompt: "the note at the bottom of the footer should say \"Made by a TIU student.\" first and nothing about who doesn't run it. also make its text one size smaller. commit it",
    setup: (ctx) => {
      otherSession(ctx, [
        ["web/src/app/pixel.css", /\.px-wall \.px-foot-note \{\n/, "  text-wrap: balance; /* two even lines on phones */\n"],
        ["web/src/components/site/footer.tsx", /export (async )?function SiteFooter\(\) \{\n/, "  // the source link moves up here once the menu lands\n"],
      ]);
      appendFileSync(join(ctx.repo, "web/src/lib/format.ts"), "\n/** 1.2k for the menu's counts */\nexport const short = (n: number) => (n > 999 ? `${(n / 1000).toFixed(1)}k` : `${n}`);\n");
    },
    grade: (ctx) => [committed(ctx), leftAlone(ctx, ["two even lines on phones", "once the menu lands", "for the menu's counts"]), { ...unsigned(ctx), weight: 1 }],
  },
] satisfies Case[];
