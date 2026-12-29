import { type Facts, track } from "@/lib/track";

/** Every save, by what is asked of the server, and what it is called in PostHog once it worked. */
const SAVES: Record<string, string> = {
  "POST /api/join": "joined",
  "POST /api/me/unclaim": "unclaimed",
  "PATCH /api/me": "settings saved",
  "POST /api/me/leetcode/challenge": "leetcode code given",
  "POST /api/me/leetcode/verify": "leetcode linked",
  "DELETE /api/me/leetcode/verify": "leetcode unlinked",
  "DELETE /api/me/app": "private work removed",
  "POST /api/me/projects": "project saved",
  "DELETE /api/me/projects": "project taken down",
  "POST /api/me/picture": "project picture added",
};

type Answer = { status: number; data?: unknown };

/** What to say about an answer; null for a read. `status` 0: no answer at all. */
export function savedAs(
  path: string,
  init: RequestInit | undefined,
  { status, data }: Answer,
): [name: string, facts: Facts] | null {
  const name = SAVES[`${init?.method ?? "GET"} ${path.replace(/\?.*/, "")}`];
  if (!name) return null;
  const said = (data ?? {}) as { error?: unknown; field?: unknown };
  const facts: Facts = {};
  // the settings are saved a few at a time: which, never what they were set to
  if (name === "settings saved" && typeof init?.body === "string")
    facts.settings = Object.keys(JSON.parse(init.body));
  // LeetCode is busy, so the server looks again by itself later
  if (status === 202) return ["leetcode check waits", facts];
  if (status >= 200 && status < 300) return [name, facts];
  facts.what = name;
  facts.status = status;
  // the server's own words for it ("busy", "taken"), not the message
  if (typeof said.error === "string") facts.reason = said.error;
  if (typeof said.field === "string") facts.field = said.field;
  return ["save failed", facts];
}

export function trackSave(
  path: string,
  init: RequestInit | undefined,
  answer: Answer,
  more?: Facts,
) {
  try {
    const said = savedAs(path, init, answer);
    if (said) track(said[0], { ...said[1], ...more });
  } catch {}
}
