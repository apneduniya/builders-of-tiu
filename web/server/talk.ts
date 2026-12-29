// What is said about a project: read for its page (src/lib/talk.ts) and for the API (functions/api/{talk,cheer,comments}.ts).
import type { D1Database, R2Bucket } from "@cloudflare/workers-types";
import type { Level } from "../../pipeline/src/schema";
import {
  NOTES,
  type Note,
  type Said,
  type Someone,
  type Talk,
  type Thread,
} from "../../pipeline/src/talk";

type Index = {
  /** the page of each GitHub account */
  byNode?: Record<string, string>;
  people: Record<
    string,
    { name: string; avatar: boolean; level?: Level | null }
  >;
};
const indexOf = (env: Store) =>
  env.DATA.get("claim-index.json").then((o) => o?.json<Index>());
/** Where someone's page is; not listed yet, where it was when they joined. */
const pageIn = (
  index: Index | undefined,
  w: { github_id: string | null; person_id: string },
) => (w.github_id ? index?.byNode?.[w.github_id] : undefined) ?? w.person_id;

type Store = { DB: D1Database; DATA: R2Bucket };
/** listed.json, written with every release (scripts/release.ts): the projects with a page, by repo in lower case. */
export type Listed = {
  projects: Record<
    string,
    {
      person: string /** logins of who wrote it, in lower case */;
      crew: string[];
    }
  >;
  /** ids of people who were taken off the site */
  gone: string[];
};
export type On = { person: string; crew: string[] };

const listed = async (env: Store): Promise<Listed> =>
  (await (await env.DATA.get("listed.json"))?.json<Listed>()) ?? {
    projects: {},
    gone: [],
  };

/** Whose page a repo is on, or null when it has none. What its maker did since the last release counts. */
export async function projectOf(env: Store, repo: string): Promise<On | null> {
  const key = repo.toLowerCase();
  const [row, all, index] = await Promise.all([
    env.DB.prepare(
      "SELECT p.off, p.github_id, p.person_id, c.login FROM projects p LEFT JOIN claims c ON c.github_id = p.github_id WHERE p.repo = ?1",
    )
      .bind(key)
      .first<{
        off: number;
        github_id: string;
        person_id: string;
        login: string | null;
      }>(),
    listed(env),
    indexOf(env),
  ]);
  if (row?.off) return null;
  const on = Object.hasOwn(all.projects, key) ? all.projects[key]! : null;
  if (!row) return on;
  return {
    person: pageIn(index, row),
    crew: [
      ...(on?.crew ?? [key.split("/")[0]!]),
      ...(row.login ? [row.login.toLowerCase()] : []),
    ],
  };
}

type Who = {
  github_id: string | null;
  person_id: string | null;
  login: string | null;
  data: string | null;
};
const nameIn = (data: string | null): string | null => {
  try {
    return (
      (JSON.parse(data ?? "null") as { name?: string } | null)?.name ?? null
    );
  } catch {
    return null;
  }
};

/** Everything said about a repo, latest first. `you` is added for whoever asks (youOf). */
export async function talkOn(env: Store, repo: string): Promise<Talk> {
  const key = repo.toLowerCase();
  const [cheers, comments, index, { gone }] = await Promise.all([
    env.DB.prepare(
      "SELECT x.note, c.github_id, c.person_id, c.login, i.data FROM cheers x JOIN claims c ON c.github_id = x.github_id LEFT JOIN instant i ON i.github_id = x.github_id WHERE x.repo = ?1 ORDER BY x.at DESC",
    )
      .bind(key)
      .all<Who & { note: string | null }>(),
    env.DB.prepare(
      "SELECT x.id, x.parent, x.text, x.at, c.github_id, c.person_id, c.login, i.data FROM comments x LEFT JOIN claims c ON c.github_id = x.github_id LEFT JOIN instant i ON i.github_id = x.github_id WHERE x.repo = ?1 ORDER BY x.at DESC LIMIT 500",
    )
      .bind(key)
      .all<
        Who & { id: string; parent: string | null; text: string; at: string }
      >(),
    indexOf(env),
    listed(env),
  ]);
  const off = new Set(gone);
  /** Someone who left or was taken off is nobody; who joined a minute ago isn't in the release yet. */
  const someone = (w: Who): Someone | null => {
    if (!w.person_id) return null;
    const id = pageIn(index, { ...w, person_id: w.person_id });
    if (off.has(id) || off.has(w.person_id)) return null;
    const p =
      index && Object.hasOwn(index.people, id) ? index.people[id] : null;
    return {
      id,
      name: p?.name ?? nameIn(w.data) ?? w.login ?? id,
      avatar: p?.avatar ?? false,
      level: p?.level ?? null,
    };
  };

  const notes = new Map<Note | "none", Someone[]>();
  const noteOf = new Map<string, Note>();
  let n = 0;
  for (const x of cheers.results) {
    const who = someone(x);
    if (!who) continue;
    const note =
      x.note && Object.hasOwn(NOTES, x.note) ? (x.note as Note) : "none";
    if (note !== "none") noteOf.set(who.id, note);
    notes.set(note, [...(notes.get(note) ?? []), who]);
    n++;
  }
  const said = comments.results.flatMap((x) => {
    const by = someone(x);
    return by
      ? [
          {
            parent: x.parent,
            it: {
              id: x.id,
              by,
              at: x.at,
              text: x.text,
              note: noteOf.get(by.id) ?? null,
            } satisfies Said,
          },
        ]
      : [];
  });
  const there = new Map(said.map((s) => [s.it.id, s.it]));
  const threads = comments.results.flatMap((x): Thread[] => {
    if (x.parent) return [];
    // answers read in the order they were written
    const replies = said
      .filter((s) => s.parent === x.id)
      .map((s) => s.it)
      .reverse();
    const it = there.get(x.id);
    if (it) return [{ ...it, replies }];
    return replies.length ? [{ id: x.id, gone: true, replies }] : [];
  });
  return {
    cheers: n,
    notes: (["useful", "design", "idea", "help", "none"] as const)
      .flatMap((note) => {
        const who = notes.get(note);
        // the page shows seven of them and how many more
        return who ? [{ note, n: who.length, who: who.slice(0, 7) }] : [];
      })
      .sort(
        (a, b) =>
          Number(a.note === "none") - Number(b.note === "none") || b.n - a.n,
      ),
    threads,
  };
}

/** The same with what the one who asks has done. */
export async function talkFor(
  env: Store,
  repo: string,
  on: On,
  c: { github_id: string; person_id: string; login: string } | null,
): Promise<Talk> {
  const [talk, mine] = await Promise.all([
    talkOn(env, repo),
    c &&
      env.DB.prepare(
        "SELECT note FROM cheers WHERE repo = ?1 AND github_id = ?2",
      )
        .bind(repo.toLowerCase(), c.github_id)
        .first<{ note: Note | null }>(),
  ]);
  if (!c) return talk;
  return {
    ...talk,
    you: {
      id: c.person_id,
      cheered: !!mine,
      note: mine?.note ?? null,
      crew: isCrew(on, c),
      maker: on.person === c.person_id,
    },
  };
}
export const isCrew = (on: On, c: { person_id: string; login: string }) =>
  on.person === c.person_id || on.crew.includes(c.login.toLowerCase());

/** Takes a comment away. One that was answered leaves its empty place, or the answers would answer nothing. */
export const takeAway = (env: Store, id: string) => [
  env.DB.prepare(
    "UPDATE comments SET github_id = NULL, text = '' WHERE id = ?1 AND EXISTS (SELECT 1 FROM comments r WHERE r.parent = ?1)",
  ).bind(id),
  env.DB.prepare(
    "DELETE FROM comments WHERE id = ?1 AND NOT EXISTS (SELECT 1 FROM comments r WHERE r.parent = ?1)",
  ).bind(id),
  env.DB.prepare("DELETE FROM reports WHERE comment = ?1").bind(id),
];
/** Everything someone said, when they leave; the repos it was about, for the pages to be drawn again. */
export async function forget(env: Store, githubId: string): Promise<string[]> {
  const { results } = await env.DB.prepare(
    "SELECT repo FROM cheers WHERE github_id = ?1 UNION SELECT repo FROM comments WHERE github_id = ?1",
  )
    .bind(githubId)
    .all<{ repo: string }>();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM cheers WHERE github_id = ?1").bind(githubId),
    env.DB.prepare("DELETE FROM reports WHERE github_id = ?1").bind(githubId),
    // answers first: a comment only their own answers hung on goes too
    env.DB.prepare(
      "DELETE FROM comments WHERE github_id = ?1 AND parent IS NOT NULL",
    ).bind(githubId),
    env.DB.prepare(
      "UPDATE comments SET github_id = NULL, text = '' WHERE github_id = ?1 AND EXISTS (SELECT 1 FROM comments r WHERE r.parent = comments.id)",
    ).bind(githubId),
    env.DB.prepare("DELETE FROM comments WHERE github_id = ?1").bind(githubId),
  ]);
  return results.map((r) => r.repo);
}

/** What was said goes along when a repository has another name: `old` was theirs, and `now` is. In one batch with that. */
export const moveTalk = (
  env: Store,
  old: string,
  now: string,
  githubId: string,
) =>
  ["cheers", "comments"].map((table) =>
    env.DB.prepare(
      `UPDATE OR IGNORE ${table} SET repo = ?3 WHERE repo = ?1 AND EXISTS (SELECT 1 FROM projects WHERE repo = ?1 AND github_id = ?2 AND off != 2) AND EXISTS (SELECT 1 FROM projects WHERE repo = ?3 AND github_id = ?2 AND off = 0)`,
    ).bind(old, githubId, now),
  );
