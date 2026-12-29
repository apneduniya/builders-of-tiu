// The signed-in owner's projects on /projects (ADR 0018).
//   GET                     what they have added
//   GET ?repo=owner/name    a filled-in form for one repo: what they said, else what GitHub says
//   POST                    add or change one, live at once
//   DELETE ?repo=           take it down

import {
  cleanProject,
  type ProjectRow,
  readEntry,
} from "../../../../pipeline/src/project-schema";
import { readmeAbout } from "../../../../pipeline/src/readme-media";
import {
  type Entry,
  type Intro,
  isOff,
  MOST,
  REPO,
} from "../../../../pipeline/src/submitted";
import { talkTag } from "../../../../pipeline/src/talk";
import {
  body,
  type ClaimRow,
  type Ctx,
  claimWith,
  claimWithin,
  type Env,
  error,
  json,
  pageOf,
  sameOrigin,
  signedSession,
} from "../../../server/core";
import {
  dangerous,
  nameNow,
  opens,
  readme,
  shotFile,
  theirs,
} from "../../../server/projects";
import { moveTalk } from "../../../server/talk";
import { projectIntro, projectSlug } from "../../../src/lib/picked";

type Row = ProjectRow & { github_id: string };
/** How many one person can have here. */
const MOST_PROJECTS = 12;

// asked for in the same trip as the session (server/core.ts), except by tidy
const rowsOf = (env: Env, id: string) =>
  env.DB.prepare(
    "SELECT * FROM projects WHERE github_id = ?1 ORDER BY added_at DESC",
  ).bind(id);
const rowFor = (env: Env, repo: string) =>
  env.DB.prepare("SELECT * FROM projects WHERE repo = ?1").bind(
    repo.toLowerCase(),
  );
const collegeOf = (env: Env, id: string) =>
  env.DB.prepare("SELECT college FROM join_requests WHERE github_id = ?1").bind(
    id,
  );

/** One of theirs that was added under a name the repository had before. */
async function renamed(env: Env, mine: Row[], repo: string) {
  const now = await Promise.all(
    mine.slice(0, 24).map((r) => nameNow(env, r.repo)),
  );
  const same = mine.filter((_, i) => now[i] === repo.toLowerCase());
  // one we took down says no, whatever else there is
  return (
    same.find((r) => r.off === 2) ?? same.find((r) => !r.off) ?? same[0] ?? null
  );
}

/** Joined from another college: they are on the board, but /projects says TIU. */
const elsewhere = (college: string | null | undefined) =>
  !!college &&
  !/^(tiu|techno india university)(?![a-z0-9])/i.test(college.trim());

/** What the site says of a repo it put up itself: by hand, or by the pipeline (pick.ts). */
async function introOf(env: Env, repo: string): Promise<Intro | null> {
  const byHand = projectIntro(...(repo.split("/") as [string, string]));
  if (byHand) return byHand;
  const all = await (await env.DATA.get("intros.json"))?.json<
    Record<string, Intro>
  >();
  const key = repo.toLowerCase();
  return all && Object.hasOwn(all, key) ? all[key]! : null;
}
/** We picked it from its owner's own repos: only they can say something about it, not everyone who has a commit there. */
const pickedFrom = async (env: Env, repo: string, c: ClaimRow) =>
  repo.split("/")[0]!.toLowerCase() !== c.login.toLowerCase() &&
  !!(await introOf(env, repo));

/** Someone else's, for as long as it is up. Once they took it down, its owner on GitHub can have it. */
const theirsNow = (row: Row, c: ClaimRow) =>
  row.github_id !== c.github_id &&
  !(
    row.off === 1 &&
    row.repo.split("/")[0]!.toLowerCase() === c.login.toLowerCase()
  );

const TAKEN = "Someone has added this one already.";
const GITHUB = "GitHub didn't answer. Try again in a minute.";
const bad = (field: string, message: string, status = 400) =>
  json({ error: "invalid", field, message }, status);

export const onRequestGet = async ({ request, env }: Ctx) => {
  const signedOut = () => error("signed-out", 401, "Sign in to add a project.");
  const s = await signedSession(env, request);
  if (!s) return signedOut();
  const repo = new URL(request.url).searchParams.get("repo");
  if (!repo || !REPO.test(repo)) {
    const { c, rest } = await claimWith(env, s, [rowsOf(env, s.g)]);
    if (!c) return signedOut();
    if (repo) return bad("repo", "That isn't a GitHub repository.");
    const mine: Entry[] = (rest[0]!.results as Row[]).flatMap((r) =>
      readEntry(r),
    );
    return json({ projects: mine.filter((e) => !isOff(e)) });
  }
  const { c, busy, rest } = await claimWithin(env, s, "draft", 120, () => [
    rowFor(env, repo),
    rowsOf(env, s.g),
  ]);
  if (!c) return signedOut();
  if (busy) return error("busy", 429, "Too many tries. Try again in an hour.");
  const row =
    (rest[0]?.results[0] as Row | undefined) ??
    (await renamed(env, (rest[1]?.results ?? []) as Row[], repo));
  if (row && (theirsNow(row, c) || row.off === 2))
    return bad("repo", row.off === 2 ? "This one can't be added." : TAKEN, 409);
  if (!row && (await pickedFrom(env, repo, c))) return bad("repo", TAKEN, 409);
  try {
    const facts = await theirs(env, c.login, repo);
    if (typeof facts === "string")
      return bad(
        "repo",
        facts === "missing"
          ? "We can't find a public repository with that name."
          : "You haven't contributed to that repository yet.",
        404,
      );
    const intro = await introOf(env, facts.full);
    const said = row && !row.off ? readEntry(row)[0] : undefined;
    const shot = shotFile(facts.full);
    return json({
      saved: !!said,
      /** the site has picked it already: it has a page they can change */
      listed: !!said || !!intro,
      auto: (await env.DATA.head(shot)) ? shot : null,
      ...(said && !isOff(said)
        ? said
        : {
            name: facts.name.slice(0, MOST.name),
            does: intro?.does ?? "",
            kind: intro?.kind ?? null,
            tag: null,
            live: facts.homepage ?? "",
            about:
              readmeAbout(await readme(env, facts.full))?.slice(
                0,
                MOST.about,
              ) ?? "",
            demo: null,
            looking: [],
            shots: [],
          }),
      repo: facts.full,
      /** its name on the site: an older one when the repository was renamed since */
      on: said ? said.repo : facts.full,
    });
  } catch (e) {
    console.error("draft", (e as Error).message);
    return error("github", 502, GITHUB);
  }
};

export const onRequestPost = async ({
  request,
  env,
  redraw,
  waitUntil,
}: Ctx) => {
  if (!sameOrigin(request))
    return error("origin", 403, "Use the form on the site.");
  const signedOut = () =>
    error("signed-out", 401, "Sign in again to save this.");
  const s = await signedSession(env, request);
  if (!s) return signedOut();
  const o = await body<{ repo?: unknown }>(request, 8_000);
  const repo = typeof o?.repo === "string" && REPO.test(o.repo) ? o.repo : null;
  const { c, busy, rest } = await claimWithin(env, s, "project", 40, () => [
    collegeOf(env, s.g),
    rowsOf(env, s.g),
    ...(repo ? [rowFor(env, repo)] : []),
  ]);
  if (!c) return signedOut();
  if (busy)
    return error("busy", 429, "Too many changes. Try again in an hour.");
  const [joined, own, same] = rest;
  if (elsewhere((joined?.results[0] as { college?: string })?.college))
    return error("elsewhere", 403, "This page is for TIU students' projects.");
  if (!repo) return bad("repo", "Pick a repository.");
  const said = cleanProject(o);
  if (!said.ok) {
    const [field, message] = Object.entries(said.errors)[0]!;
    return json({ error: "invalid", field, message, errors: said.errors }, 400);
  }
  const p = said.value;
  if (p.shots.some((s) => !s.startsWith(`${c.person_id}-`)))
    return bad("shots", "Add the pictures again.");

  const all = (own?.results ?? []) as Row[];
  const before =
    (same?.results[0] as Row | undefined) ?? (await renamed(env, all, repo));
  if (before && (theirsNow(before, c) || before.off === 2))
    return bad(
      "repo",
      before.off === 2 ? "This one can't be added." : TAKEN,
      409,
    );
  if (!before && (await pickedFrom(env, repo, c)))
    return bad("repo", TAKEN, 409);
  const mine = all.filter((r) => !r.off);
  // one they took down counts again when it comes back
  if ((!before || before.off) && mine.length >= MOST_PROJECTS)
    return bad(
      "repo",
      `You have ${MOST_PROJECTS} here. Take one down to add another.`,
      409,
    );
  const was = before && readEntry(before)[0];
  const sameLink = !!was && !isOff(was) && was.live === p.live;
  const host = new URL(request.url).hostname;
  const reach = sameLink ? Promise.resolve(p.live) : opens(env, p.live, host);
  const [facts, open, unsafe, there] = await Promise.all([
    theirs(env, c.login, repo).catch(() => null),
    reach,
    // where it leads as well as what they typed: a short link can hide either
    reach.then((end) => dangerous(env, [...new Set([p.live, end ?? p.live])])),
    Promise.all(p.shots.map((s) => env.DATA.head(`uploads/${s}`))),
  ]);
  if (!facts) return error("github", 502, GITHUB);
  if (typeof facts === "string")
    return bad("repo", "Pick a public repository you have worked on.");
  if (unsafe)
    return bad("live", "Google warns people about this address, so we can't.");
  if (!open)
    return bad(
      "live",
      "We couldn't open that. Check the address, or try later.",
    );
  if (there.some((x) => !x)) return bad("shots", "Add the pictures again.");

  const now = new Date().toISOString();
  const { full, stars, lang } = facts;
  // renamed since: it goes on under its new name, in the same place
  const old = before && before.repo !== full.toLowerCase() ? before.repo : null;
  // only its first owner can write a row, however close together two people press Publish
  // and only while they are still signed in: the checks above take seconds, enough to unclaim in another tab
  const write = env.DB.prepare(
    "INSERT INTO projects (repo, github_id, person_id, data, off, added_at, updated_at) SELECT ?1, ?2, ?3, ?4, 0, ?6, ?5 FROM claims WHERE github_id = ?2 AND v = ?7 ON CONFLICT(repo) DO UPDATE SET data = ?4, github_id = ?2, person_id = ?3, off = 0, updated_at = ?5 WHERE (github_id = ?2 AND off != 2) OR (off = 1 AND ?8) RETURNING repo",
  ).bind(
    full.toLowerCase(),
    c.github_id,
    c.person_id,
    JSON.stringify({ ...p, full, stars, lang }),
    now,
    old ? before!.added_at : now,
    s.v,
    full.split("/")[0]!.toLowerCase() === c.login.toLowerCase() ? 1 : 0,
  );
  // the old row goes only when the new one is theirs: a teammate may have added it under the new name
  const drop = env.DB.prepare(
    "DELETE FROM projects WHERE repo = ?1 AND github_id = ?2 AND off != 2 AND EXISTS (SELECT 1 FROM projects WHERE repo = ?3 AND github_id = ?2 AND off = 0) AND EXISTS (SELECT 1 FROM claims WHERE github_id = ?2 AND v = ?4)",
  ).bind(old, c.github_id, full.toLowerCase(), s.v);
  const { c: still, rest: wrote } = await claimWith(
    env,
    s,
    old
      ? [write, ...moveTalk(env, old, full.toLowerCase(), c.github_id), drop]
      : [write],
  );
  if (!still) return signedOut();
  if (!wrote[0]?.results.length) return bad("repo", TAKEN, 409);
  const at = await pageOf(env, c);
  // other people's project pages may lead to its old address
  await redraw([
    `owner:${at}`,
    "release",
    ...(old ? ["profiles", "cheers", talkTag(full)] : []),
  ]);
  waitUntil(tidy(env, c).catch((e) => console.error("tidy", e)));
  // two of theirs can share a name, and which comes first is the page's business (lib/listings.ts): the gallery, then
  const name = full.split("/")[1]!;
  const twin =
    (full.split("/")[0]!.toLowerCase() !== c.login.toLowerCase() &&
      !!(await introOf(env, `${c.login}/${name}`))) ||
    mine.some(
      (r) =>
        r.repo !== full.toLowerCase() &&
        r.repo !== old &&
        r.repo.endsWith(`/${name.toLowerCase()}`),
    );
  const page = twin
    ? "/projects/"
    : `/u/${at}/p/${projectSlug(name) || "project"}/`;
  return json({ ok: true, page });
};

export const onRequestDelete = async ({
  request,
  env,
  redraw,
  waitUntil,
}: Ctx) => {
  if (!sameOrigin(request))
    return error("origin", 403, "Use the button on the site.");
  const s = await signedSession(env, request);
  const repo = new URL(request.url).searchParams.get("repo") ?? "";
  const { c, rest } = s
    ? await claimWith(env, s, [rowFor(env, repo)])
    : { c: null, rest: [] };
  if (!c) return error("signed-out", 401, "Sign in again to take this down.");
  if (!REPO.test(repo)) return bad("repo", "Pick a repository.");
  const now = new Date().toISOString();
  const row = rest[0]?.results[0] as Row | undefined;
  if (row && theirsNow(row, c)) return bad("repo", TAKEN, 409);
  // one we had picked has no row until its owner says something about it
  if (!row && repo.split("/")[0]!.toLowerCase() !== c.login.toLowerCase())
    return error("missing", 404, "That project isn't here.");
  await env.DB.prepare(
    "INSERT INTO projects (repo, github_id, person_id, data, off, added_at, updated_at) VALUES (?1, ?2, ?3, NULL, 1, ?4, ?4) ON CONFLICT(repo) DO UPDATE SET data = NULL, off = MAX(off, 1), updated_at = ?4 WHERE github_id = ?2",
  )
    .bind(repo.toLowerCase(), c.github_id, c.person_id, now)
    .run();
  // other people's project pages may lead to it
  await redraw([`owner:${await pageOf(env, c)}`, "release", "profiles"]);
  waitUntil(tidy(env, c).catch((e) => console.error("tidy", e)));
  return json({ ok: true });
};

/** Deletes their pictures that no project uses, an hour after they were sent: a form may still be open. */
async function tidy(env: Env, c: ClaimRow) {
  const used = new Set(
    (await rowsOf(env, c.github_id).all<Row>()).results
      .flatMap((r) => readEntry(r))
      .flatMap((e) => (isOff(e) ? [] : e.shots.map((s) => `uploads/${s}`))),
  );
  const { objects } = await env.DATA.list({
    prefix: `uploads/${c.person_id}-`,
  });
  const mine = new RegExp(`^uploads/${c.person_id}-[a-z0-9]{16}\\.`);
  const old = objects.filter(
    (f) =>
      mine.test(f.key) &&
      !used.has(f.key) &&
      Date.now() - f.uploaded.getTime() > 3_600_000,
  );
  if (old.length) await env.DATA.delete(old.map((f) => f.key));
}
