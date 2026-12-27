// Who wrote a project: the people GitHub counts commits for on its main branch, most first. For a project's own page.
import { rest } from "./sources/github";

export type Contributor = { login: string; commits: number };

/** Coding agents that commit from an ordinary account. GitHub marks every other bot itself. */
const AGENTS = new Set(["claude", "cursoragent", "copilot", "codex", "devin-ai", "lovable-dev", "aider", "actions-user"]);

export function people(answer: unknown): Contributor[] {
  if (!Array.isArray(answer)) return [];
  return (answer as { login?: unknown; type?: unknown; contributions?: unknown }[]).flatMap((c) =>
    typeof c?.login === "string" && /^[a-z0-9-]+$/i.test(c.login) && c.type === "User" && !AGENTS.has(c.login.toLowerCase()) && typeof c.contributions === "number"
      ? [{ login: c.login, commits: c.contributions }]
      : [],
  );
}

/** Null when GitHub didn't say: what was known stays. */
export const contributors = (repo: string): Promise<Contributor[] | null> =>
  rest<unknown>(`repos/${repo}/contributors?per_page=30`).then(people, () => null);
