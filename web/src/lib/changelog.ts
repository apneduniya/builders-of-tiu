import FILES from "@/generated/changelog";

/** One entry of /changelog: a file in docs/changelog/, whose README says how to write one. */
export type Entry = {
  slug: string;
  path: string;
  /** 2026-12-28 */
  day: string;
  date: string;
  title: string;
  summary: string;
  body: string;
  /** the last section, which the page keeps folded */
  measured: string;
};

const MEASURED = "## How this was measured\n";

/** A file this can't read must fail the build, not vanish from the page. */
export function entryOf({ file, text }: { file: string; text: string }): Entry {
  const [, day, slug] =
    file.match(/^(\d{4}-\d\d-\d\d)-([a-z0-9]+(?:-[a-z0-9]+)*)\.md$/) ?? [];
  const [, title, summary, rest] =
    text.match(/^# (.+)\n\n([^#\n].*)\n(?:\n([\s\S]*))?$/) ?? [];
  const at = Date.parse(`${day}T00:00:00Z`);
  if (!day || !slug || !title || !summary || Number.isNaN(at))
    throw new Error(`docs/changelog/${file}: see the README there`);
  if (title.length > 30)
    throw new Error(`docs/changelog/${file}: the title is over 30 characters`);
  const [body = "", measured = ""] = (rest ?? "").split(MEASURED);
  return {
    slug,
    path: `/changelog/${slug}`,
    day,
    date: new Date(at).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }),
    title,
    summary,
    body: body.trim(),
    measured: measured.trim(),
  };
}

/** Newest first. Two entries can't share an address. */
export function entriesOf(files: { file: string; text: string }[]): Entry[] {
  const all = files
    .map(entryOf)
    .sort((a, b) => b.day.localeCompare(a.day) || a.slug.localeCompare(b.slug));
  const twice = all.find((e, i) => all.findIndex((o) => o.slug === e.slug) < i);
  if (twice) throw new Error(`docs/changelog: two entries are ${twice.slug}`);
  return all;
}

export const ENTRIES = entriesOf(FILES);

/** "1,183 ms" as 1183, to draw it; null when it isn't a number. */
export const amount = (s: string) => {
  const n = Number.parseFloat(s.replaceAll(",", ""));
  return Number.isFinite(n) && n >= 0 ? n : null;
};
