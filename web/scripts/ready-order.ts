/** What ready.ts remembers from one run to the next. */
export type Done = {
  /** the build and what stands around every page: another one means every profile again */
  of: string;
  /** id -> the code their page had when it was opened */
  pages: Record<string, string>;
  /** the build that is live, and when it was first seen */
  build?: string;
  since?: number;
  /** who waits until the build has stayed: id -> the code their page had when that was decided */
  later?: Record<string, string>;
};

/** A deploy is often replaced by the next one within minutes, and drawing everyone for it was for nothing. */
export const STAYED = 15 * 60_000;

/**
 * Who is opened now, and what to remember. After a deploy that is whoever people open (`wanted`), and the rest once the build
 * has stayed. Someone a release changed never waits, and without a list nobody does.
 */
export function order(
  before: Done | null,
  now: {
    of: string;
    build: string;
    pages: Record<string, string>;
    wanted: Set<string> | null;
    at: number;
  },
): { todo: string[]; done: Done } {
  const { of, build, pages, wanted, at } = now;
  const same = before?.of === of;
  // the build's own age: a new star also means everyone again, but must not make them wait longer
  const since = before?.build === build ? (before.since ?? at) : at;
  const rest = same
    ? Object.entries(before.later ?? {})
    : Object.entries(pages).filter(([id]) => wanted && !wanted.has(id));
  const later = Object.fromEntries(
    at - since < STAYED ? rest.filter(([id, code]) => pages[id] === code) : [],
  );
  const done: Done = {
    of,
    build,
    since,
    later,
    pages: same ? before.pages : {},
  };
  const todo = Object.keys(pages).filter(
    (id) => done.pages[id] !== pages[id] && !(id in later),
  );
  return { todo, done };
}

/** The project pages the gallery links to, by whose they are: id -> addresses. */
export function projectsIn(gallery: string): Map<string, string[]> {
  const of = new Map<string, string[]>();
  for (const path of new Set(
    gallery.match(/\/u\/[\w.-]+\/p\/[\w.%-]+/g) ?? [],
  )) {
    const id = path.split("/")[2]!;
    of.set(id, [...(of.get(id) ?? []), `${path}/`]);
  }
  return of;
}
