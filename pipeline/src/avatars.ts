// Mirror profile photos into the site's public folder (ADR 0005): GitHub avatar, else LeetCode avatar.
// Three sizes as WebP: rows, the profile, and the profile photo opened large. Refreshed weekly; people no longer listed are removed.
import { existsSync, mkdirSync, readdirSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const UA = "Mozilla/5.0 (compatible; tiu-leaderboard; +https://boogles.dev)";
const WEEK = 7 * 86_400_000;
/** Photos looked at again in one build: those looked at together come due together, and everyone waits for the build. */
const REFRESH = 10;
/** No further one is started after this long, so a photo host that hangs costs each build one or two timeouts, not ten. */
const REFRESH_MS = 10_000;
const ALLOWED = /^https:\/\/(avatars\.githubusercontent\.com|assets\.leetcode\.com|aliyun-lc-upload\.oss-cn-hangzhou\.aliyuncs\.com)\//;
// LeetCode's default avatar is a generic picture; the site's own gradient is nicer than that.
const LC_DEFAULT = /default_avatar|avatar_\d+\.png$/i;
/** A look that got no answer is tried again after a day, not a week. */
const RETRY = 86_400_000;

export type AvatarSource = { id: string; urls: string[] };

/** GitHub's default avatar is a two-colour 5x5 pixel pattern. Sampled small, it has at most two colours; a photo has many.
 *  Those people get the site's generated gradient instead of a pattern that looks like an error. */
export async function isIdenticon(input: Buffer | string) {
  const { data } = await sharp(input).resize(24, 24, { kernel: "nearest", fit: "fill" }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let px: [number, number, number][] = [];
  for (let i = 0; i < data.length; i += 3) px.push([data[i]!, data[i + 1]!, data[i + 2]!]);
  const total = px.length;
  const near = (a: number[], b: number[]) => Math.abs(a[0]! - b[0]!) + Math.abs(a[1]! - b[1]!) + Math.abs(a[2]! - b[2]!) < 40;
  let covered = 0;
  for (let round = 0; round < 2 && px.length; round++) {
    // the most common colour (compression noise tolerated), then everything close to it
    const seed = px.reduce((best, p) => (px.filter((q) => near(p, q)).length > px.filter((q) => near(best, q)).length ? p : best), px[0]!);
    const rest = px.filter((q) => !near(seed, q));
    covered += px.length - rest.length;
    px = rest;
  }
  return covered / total >= 0.92;
}

export async function syncAvatars(dir: string, sources: AvatarSource[], now = Date.now(), markers = join(dir, "..", "..", "..", "data", "cache", "avatar-none")): Promise<Set<string>> {
  mkdirSync(dir, { recursive: true });
  mkdirSync(markers, { recursive: true });
  const have = new Set<string>();
  const keep = new Set<string>();
  const fresh = (file: string) => {
    try {
      return now - statSync(file).mtimeMs < WEEK;
    } catch {
      return false;
    }
  };
  /** when we last looked for this person's photo, whether or not there was one; 0: never */
  const lookedAt = (id: string) => Math.max(...[join(markers, `${id}.none`), join(dir, `${id}-256.webp`)].map((f) => statSync(f, { throwIfNoEntry: false })?.mtimeMs ?? 0));
  const due = sources.map(({ id }) => ({ id, at: lookedAt(id) })).filter(({ at }) => at && now - at >= WEEK).sort((a, b) => a.at - b.at).map(({ id }) => id);
  const turn = new Set(due.slice(0, REFRESH));
  const later = new Set(due.slice(REFRESH));
  let started = 0;
  for (const { id, urls } of sources) {
    const sm = join(dir, `${id}-96.webp`);
    const md = join(dir, `${id}-160.webp`); // the podium, on most phones
    const lg = join(dir, `${id}-256.webp`);
    const xl = join(dir, `${id}-512.webp`);
    const none = join(markers, `${id}.none`); // remembers "no usable photo" for a week, so default avatars aren't refetched daily
    keep.add(`${id}-96.webp`).add(`${id}-160.webp`).add(`${id}-256.webp`).add(`${id}-512.webp`);
    if (fresh(none)) continue;
    if (turn.has(id) && performance.now() - (started ||= performance.now()) > REFRESH_MS) later.add(id);
    if (later.has(id)) {
      if (existsSync(lg)) have.add(id); // the photo there is stays until its turn, in one of the next builds
      continue;
    }
    // telling a photo from a default picture takes longer than everything else here, so each file is looked at once
    const photo = join(markers, `${id}.photo`);
    const looked = existsSync(photo) && existsSync(lg) && statSync(photo).mtimeMs >= statSync(lg).mtimeMs;
    const usable = existsSync(lg) && (looked || !(await isIdenticon(lg).catch(() => true))); // a damaged file is no photo
    const good = usable && fresh(lg);
    if (good && !looked) writeFileSync(photo, "");
    if (good && existsSync(xl)) {
      if (!existsSync(md)) await sharp(xl).resize(160, 160).webp({ quality: 82 }).toFile(md);
      have.add(id);
      continue;
    }
    let found = false;
    let failed = false; // no answer about the photo, which isn't the same as an answer that there is none
    for (const url of urls) {
      if (failed && usable) break; // the photo there is may be this source's: the next one's shouldn't take its place
      if (!ALLOWED.test(url) || LC_DEFAULT.test(url)) continue;
      try {
        const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(20_000) });
        if (!res.ok) {
          failed ||= res.status >= 500 || res.status === 429;
          continue;
        }
        const buf = Buffer.from(await res.arrayBuffer());
        if (await isIdenticon(buf)) continue; // try the next source (LeetCode), else the gradient
        // strip metadata; square crop; four sizes, the large one never blown up past its source
        await sharp(buf).resize(512, 512, { fit: "cover", withoutEnlargement: true }).webp({ quality: 82 }).toFile(xl);
        await sharp(buf).resize(256, 256, { fit: "cover" }).webp({ quality: 82 }).toFile(lg);
        await sharp(buf).resize(160, 160, { fit: "cover" }).webp({ quality: 82 }).toFile(md);
        await sharp(buf).resize(96, 96, { fit: "cover" }).webp({ quality: 80 }).toFile(sm);
        writeFileSync(photo, ""); // the original passed; its smaller copies can look plainer, so they aren't judged again
        have.add(id);
        found = true;
        break;
      } catch (e) {
        failed = true;
        console.error(`avatar ${id}: ${(e as Error).message}`);
      }
    }
    if (found) continue;
    // only the large size was missing and the source didn't answer: keep the photo there is, try again next run
    if (good) have.add(id);
    else {
      const kept = failed && usable; // the weekly look got no answer: the photo there is stays
      if (kept) have.add(id);
      const looks = kept ? [lg, photo] : [none];
      writeFileSync(looks.at(-1)!, "");
      const at = new Date(now - WEEK + RETRY);
      if (failed) for (const f of looks) utimesSync(f, at, at);
    }
  }
  for (const f of readdirSync(dir)) {
    const id = f.replace(/-(96|160|256|512)\.webp$/, "");
    if (!keep.has(f) || (f.endsWith(".webp") && !have.has(id))) rmSync(join(dir, f));
  }
  return have;
}
