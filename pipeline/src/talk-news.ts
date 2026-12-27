// Tells Adarsh what was said on project pages since the last look, and which comments someone reported: nobody reads them first
// (ADR 0019). usage: bun src/talk-news.ts
import { sql } from "./lib/d1";
import { paths, readJson, writeJson } from "./lib/paths";

type Line = { id: string; repo: string; text: string; at: string; person: string };
export function talkMessage(said: Line[], reported: (Line & { n: number })[]): string | null {
  const most = 8;
  const show = (x: Line) => `*${x.person}* on ${x.repo}: ${x.text.replace(/\s+/g, " ").slice(0, 160)}`;
  const parts = [
    reported.length && `Builders of TIU: ${reported.length === 1 ? "a comment was" : `${reported.length} comments were`} reported.\n${reported.map((r) => `${show(r)}\n(${r.id})`).join("\n")}\nShould it go? Tell me and I'll take it down.`,
    said.length && `Builders of TIU: ${said.length === 1 ? "a new comment" : `${said.length} new comments`}.\n${said.slice(0, most).map(show).join("\n")}${said.length > most ? `\nand ${said.length - most} more` : ""}`,
  ];
  return parts.filter(Boolean).join("\n\n") || null;
}

if (import.meta.main) {
  const now = new Date().toISOString();
  const { at } = await readJson<{ at: string }>(paths.talkSeen, { at: now });
  const FROM = "x.repo, x.text, x.id, COALESCE(c.person_id, '?') AS person";
  const said = await sql<Line>(`SELECT ${FROM}, x.at FROM comments x LEFT JOIN claims c ON c.github_id = x.github_id WHERE x.github_id IS NOT NULL AND x.at > ?1 AND x.at <= ?2 ORDER BY x.at`, at, now);
  const reported = await sql<Line & { n: number }>(`SELECT ${FROM}, MIN(r.at) AS at, COUNT(*) AS n FROM reports r JOIN comments x ON x.id = r.comment LEFT JOIN claims c ON c.github_id = x.github_id GROUP BY x.id HAVING MIN(r.at) > ?1 AND MIN(r.at) <= ?2`, at, now);
  const text = talkMessage(said, reported);
  if (text && !process.env.QUIET && (await Bun.spawn(["notify", text], { stdout: "ignore", stderr: "ignore" }).exited)) throw new Error("couldn't tell Adarsh about the comments");
  // only once it was sent: a message that didn't go out is tried again
  await writeJson(paths.talkSeen, { at: now });
}
