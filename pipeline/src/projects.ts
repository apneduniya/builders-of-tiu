// What a profile's project cards show: a real picture, what it is built with, and the places to open it.
// Reads the public snapshot, writes data/public/projects.json and mirrors the pictures into web/public/projects, so
// visitors' browsers never contact the linked sites (like avatars and favicons, ADR 0005 and 0009).
// The picture is, in order: the live site's first screen, the README's demo video, the README's first picture.
// usage: bun src/projects.ts [owner/repo …]   (named repos only: refreshes those and leaves the rest)
//        bun src/projects.ts --new             (only the ones never looked at, such as a repo someone just picked)
//        bun src/projects.ts --most 20         (the 20 looked at longest ago, of those that are due)
import { mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import type { Browser } from "playwright-core";
import sharp from "sharp";
import { type Contributor, contributors } from "./contributors";
import { publicHost, safeGet } from "./favicons";
import { paths, readJson } from "./lib/paths";
import { demoVideo, readmeAbout, readmeImages, readmeLive } from "./readme-media";
import { safeBrowser } from "./safe-browser";
import type { Snapshot } from "./schema";
import { gql } from "./sources/github";
import { cleanLink, type Entry, type Intro, isOff } from "./submitted";
import { stackOf } from "./stack";

export type Project = {
  stack: string[];
  /** file in /projects, or null */
  shot: string | null;
  shotOf: "site" | "video" | "readme" | null;
  /** where it runs, only while it answers */
  live: string | null;
  demo: string | null;
  /** its README's opening, for a project's own page; missing when it has none, or was last looked at before 27 Dec 2026 */
  about?: string;
  /** for one its maker added (submitted.ts): the address they gave, which `live` and the picture are of */
  asked?: string;
  /** the people who wrote it, most commits first; missing until it is next looked at */
  contributors?: Contributor[];
  /** what the gallery says of it, when it goes in by itself (pick.ts); only in a release */
  intro?: Intro;
  checkedAt: number;
};
const DAY = 86_400_000;
const WEEK = 7 * DAY;
const DIR = paths.projectShots;
const W = 800;
const H = 500;
/** Links that open an app or an account page, not the project itself: a button, but no screenshot. */
const NO_SHOT = /(^|\.)(discord\.com|discord\.gg|github\.com|youtube\.com|youtu\.be|linkedin\.com|google\.com|t\.me|tinyurl\.com|bit\.ly|figma\.com|npmjs\.com|kaggle\.com)$/;

const FILES = {
  readme: "README.md", readme2: "readme.md", readme3: "Readme.md",
  pkg: "package.json", pkgF: "frontend/package.json", pkgC: "client/package.json", pkgB: "backend/package.json", pkgS: "server/package.json",
  req: "requirements.txt", reqB: "backend/requirements.txt", reqS: "server/requirements.txt", pyp: "pyproject.toml",
  pub: "pubspec.yaml", pom: "pom.xml", gradle: "build.gradle", comp: "composer.json",
} as const;
type Blob = { text?: string | null } | null;
type RepoFiles = Record<keyof typeof FILES, Blob> & { isPrivate: boolean; repositoryTopics: { nodes: { topic: { name: string } }[] } };

async function readRepos(repos: [owner: string, name: string][]): Promise<(RepoFiles | null)[]> {
  const files = Object.entries(FILES).map(([k, f]) => `${k}:object(expression:${JSON.stringify(`HEAD:${f}`)}){... on Blob{text}}`).join(" ");
  const q = repos.map(([o, n], i) => `r${i}:repository(owner:${JSON.stringify(o)},name:${JSON.stringify(n)}){isPrivate repositoryTopics(first:12){nodes{topic{name}}} ${files}}`).join(" ");
  const d = await gql<Record<string, RepoFiles | null>>(`{${q}}`, {});
  return repos.map((_, i) => d[`r${i}`] ?? null);
}

async function save(body: Buffer, file: string, position: "top" | "centre"): Promise<boolean> {
  try {
    const img = sharp(body, { limitInputPixels: 60_000_000 });
    const m = await img.metadata();
    const ratio = (m.width ?? 0) / (m.height || 1);
    if ((m.width ?? 0) < 400 || ratio < 1 || ratio > 3) return false;
    const out = await img.resize(W, H, { fit: "cover", position }).flatten({ background: "#fff" }).webp({ quality: 76 }).toBuffer();
    // a blank or nearly blank page says nothing
    if ((await sharp(out).stats()).entropy < 1) return false;
    await Bun.write(file, out);
    return true;
  } catch {
    return false;
  }
}

/** YouTube's 4:3 thumbnail has black bars above and below the picture; cut them off. */
const unbar = (b: Buffer) => sharp(b).extract({ left: 0, top: 45, width: 480, height: 270 }).toBuffer().catch(() => b);

/** What a visitor would get: "closed" is gone, paused or behind someone's login; "unknown" is a timeout or a bot check. */
export function verdict(status: number, finalUrl: string, text: string): "open" | "closed" | "unknown" {
  if (/deployment_(paused|disabled|not_found)|deployment is currently unavailable|page isn.t public yet|there isn.t a github pages site here/i.test(text)) return "closed";
  if (/^https:\/\/vercel\.com\/(login|sso)/.test(finalUrl)) return "closed";
  if (status === 404 || status === 410 || status >= 500 || /^\s*(404\b|not found)/i.test(text)) return "closed";
  if (status === 401 || status === 403 || status === 429 || /verifying your browser|just a moment|verify you are human/i.test(text)) return "unknown";
  return "open";
}

async function shoot(browser: Browser, url: string, file: string): Promise<{ state: "open" | "closed" | "unknown"; shot: boolean }> {
  if (!(await publicHost(new URL(url)))) return { state: "closed", shot: false };
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce", acceptDownloads: false, serviceWorkers: "block" });
  try {
    const page = await ctx.newPage();
    // free hosts put sites to sleep and take half a minute to wake them
    const res = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 40_000 }).catch((e) => (/timeout/i.test(String(e)) ? ("unknown" as const) : ("closed" as const)));
    if (!res || typeof res === "string") return { state: res || "unknown", shot: false };
    await page.waitForLoadState("networkidle", { timeout: 6_000 }).catch(() => {});
    await page.waitForTimeout(1_500);
    const text = (await page.evaluate("document.body?.innerText ?? ''").catch(() => "")) as string;
    const state = verdict(res.status(), page.url(), text);
    if (state !== "open" || NO_SHOT.test(new URL(page.url()).hostname) || /application error: a client-side|service waking up|application loading|app has gone to sleep/i.test(text)) return { state, shot: false };
    const png = await page.screenshot({ timeout: 10_000, animations: "disabled" });
    return { state, shot: await save(png, file, "top") };
  } catch {
    return { state: "unknown", shot: false };
  } finally {
    await ctx.close().catch(() => {});
  }
}

type Look = { key: string; owner: string; r: { name: string; homepage: string | null; lang: string | null }; asked?: string };
/** The repos on profiles, and the ones people added (submitted.ts), whose own address is the one to look at. */
export function toLookAt(people: Snapshot["people"], added: Entry[]): Look[] {
  const all = new Map<string, Look>();
  for (const p of people) if (p.github && p.gh) for (const r of p.gh.repos) all.set(`${p.github}/${r.name}`.toLowerCase(), { key: `${p.github}/${r.name}`, owner: p.github, r });
  for (const e of added) {
    if (isOff(e)) continue;
    const [owner, name] = e.repo.split("/") as [string, string];
    const was = all.get(e.repo.toLowerCase());
    all.set(e.repo.toLowerCase(), { key: was?.key ?? e.repo, owner, r: { name, homepage: e.live, lang: e.lang ?? was?.r.lang ?? null }, asked: e.live });
  }
  return [...all.values()];
}
/** Never looked at, or its maker has given another address since. */
export const unseen = (x: Look, old: Record<string, Project>) => !old[x.key] || (!!x.asked && old[x.key]!.asked !== x.asked);

/** The address to look at. One typed with http:// or without either is tried at https://, and one that isn't an address is left alone. */
export const siteOf = (homepage: string | null): string | null => (homepage?.startsWith("https://") && URL.canParse(homepage) ? homepage : cleanLink(homepage));

/** Each project is looked at once a week, the ones never looked at first. */
export const dueNow = <T extends { key: string }>(all: T[], old: Record<string, Pick<Project, "checkedAt">>, now: number, most = Infinity): T[] =>
  all
    .map((x) => ({ x, at: old[x.key]?.checkedAt ?? 0 }))
    .filter(({ at }) => now - at > WEEK)
    .sort((a, b) => a.at - b.at)
    .slice(0, most)
    .map(({ x }) => x);

if (import.meta.main) {
  const args = process.argv.slice(2);
  const onlyNew = args.includes("--new");
  const most = args[0] === "--most" ? Number(args[1]) : undefined;
  if (most !== undefined && !(most > 0)) throw new Error("--most needs a number");
  const only = new Set(most || onlyNew ? [] : args.map((a) => a.toLowerCase()));
  const snapshot = (await Bun.file(paths.snapshot).json()) as Snapshot;
  const old = await readJson<Record<string, Project>>(paths.projects, {});
  const now = Date.now();
  mkdirSync(DIR, { recursive: true });
  const all = toLookAt(snapshot.people, await readJson<Entry[]>(paths.submitted, []));
  const out: Record<string, Project> = {};
  for (const { key } of all) if (old[key]) out[key] = old[key];
  const due = onlyNew ? all.filter((x) => unseen(x, old)) : only.size ? all.filter(({ key }) => only.has(key.toLowerCase())) : dueNow(all, old, now, most);
  if (!due.length) {
    console.log("projects: nothing to look at");
    process.exit(0);
  }
  const read = new Map<string, RepoFiles | null>();
  const chunks = Array.from({ length: Math.ceil(due.length / 20) }, (_, i) => due.slice(i * 20, i * 20 + 20));
  const pool = async <T>(items: T[], n: number, f: (x: T) => Promise<void>) => {
    const it = items.values();
    await Promise.all(Array.from({ length: n }, async () => { for (const x of it) await f(x); }));
  };
  await pool(chunks, 3, async (c) => {
    const got = await readRepos(c.map((x) => [x.owner, x.r.name])).catch(() => null);
    // one renamed or deleted repo fails its whole batch: read that batch one by one
    for (const [i, x] of c.entries()) read.set(x.key, got ? got[i]! : ((await readRepos([[x.owner, x.r.name]]).catch(() => null))?.[0] ?? null));
  });
  const { browser, close } = await safeBrowser();
  await pool(due, 4, async ({ key, r, asked }) => {
    const f = read.get(key);
    if (!f || f.isPrivate) {
      // unreadable today: keep what we had and look again tomorrow, so it isn't first in line until then; private: never shown
      if (old[key]) out[key] = { ...old[key], checkedAt: now - WEEK + DAY };
      return;
    }
    const md = f.readme?.text ?? f.readme2?.text ?? f.readme3?.text ?? "";
    const name = `${key.toLowerCase().replace("/", "--").replace(/[^a-z0-9_-]+/g, "-")}.webp`;
    const file = join(DIR, name);
    const demo = demoVideo(md);
    let live = siteOf(r.homepage) ?? readmeLive(md, r.name);
    let shotOf: Project["shotOf"] = null;
    if (live) {
      const s = await shoot(browser, live, file);
      const was = old[key];
      if (s.state === "closed" || (s.state === "unknown" && was && !was.live && was.asked === asked)) live = null;
      // couldn't look today: last week's picture still stands
      if (s.shot || (s.state === "unknown" && live && was?.live === live && was.shotOf === "site")) shotOf = "site";
    }
    if (!shotOf && demo) {
      const t = await safeGet(demo.thumb, 12_000_000);
      if (t && (await save(demo.thumb.includes("ytimg") ? await unbar(t.body) : t.body, file, "centre"))) shotOf = "video";
    }
    if (!shotOf)
      for (const src of readmeImages(md, key).slice(0, 4)) {
        const t = await safeGet(src, 12_000_000).catch(() => null);
        if (t && (await save(t.body, file, "top"))) {
          shotOf = "readme";
          break;
        }
      }
    const about = readmeAbout(md);
    const by = (await contributors(key)) ?? old[key]?.contributors;
    out[key] = {
      ...(about ? { about } : {}),
      ...(by?.length ? { contributors: by } : {}),
      ...(asked ? { asked } : {}),
      stack: stackOf(
        { package: [f.pkg, f.pkgF, f.pkgC, f.pkgB, f.pkgS].map((b) => b?.text), python: [f.req, f.reqB, f.reqS, f.pyp].map((b) => b?.text), pubspec: f.pub?.text, java: [f.pom?.text, f.gradle?.text], composer: f.comp?.text },
        f.repositoryTopics.nodes.map((n) => n.topic.name),
        r.lang,
      ),
      shot: shotOf ? name : null, shotOf, live, demo: demo?.url ?? null, checkedAt: now,
    };
  });
  await close();
  const keep = new Set(Object.values(out).map((p) => p.shot));
  for (const f of readdirSync(DIR)) if (!keep.has(f)) rmSync(join(DIR, f));
  await Bun.write(paths.projects, JSON.stringify(out));
  const v = Object.values(out);
  const kb = readdirSync(DIR).reduce((s, f) => s + statSync(join(DIR, f)).size, 0) / 1024;
  console.log(`projects: ${v.length} known, ${due.length} checked; pictures: ${["site", "video", "readme"].map((k) => `${v.filter((p) => p.shotOf === k).length} ${k}`).join(", ")} (${Math.round(kb)} KB); live: ${v.filter((p) => p.live).length}`);
}
