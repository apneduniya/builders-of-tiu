/** What the search engines were last told, by address: the code the page had then (kept.ts), and when. */
export type Told = Record<string, { code?: string; at: number }>;

/** Ranks move all day, and a page that is reported for each of them is soon ignored. */
export const AGAIN = 7 * 86_400_000;

/** The code of what a page shows. A project's page goes with its maker's; some pages, like /method, have none. */
export function codeOf(
  path: string,
  kept: { pages: Record<string, string>; shared?: Record<string, string> },
): string | undefined {
  const id = path.match(/^\/u\/([^/]+)\//)?.[1];
  return id ? kept.pages[id] : kept.shared?.[path];
}

/**
 * Which addresses to report, and what to remember once they are. New ones and ones that left the sitemap go at once; one
 * that shows something else goes when it was last reported a week ago.
 */
export function news(
  before: Told,
  now: Map<string, string | undefined>,
  at: number,
): { fresh: string[]; changed: string[]; gone: string[]; told: Told } {
  const fresh: string[] = [];
  const changed: string[] = [];
  const told: Told = {};
  for (const [path, code] of now) {
    const was = before[path];
    if (!was) fresh.push(path);
    else if (code && code !== was.code && at - was.at >= AGAIN)
      changed.push(path);
    else {
      told[path] = was;
      continue;
    }
    told[path] = { code, at };
  }
  const gone = Object.keys(before).filter((path) => !now.has(path));
  return { fresh, changed, gone, told };
}
