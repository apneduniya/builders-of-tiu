// Pages that must stop opening: whoever is taken off the board leaves a link behind, in a browser or a README. Each of these
// addresses leads to the board (web/src/lib/release.ts, `removed`).
import type { Manual } from "./manual";

/** A login or `lc:username` from the private lists, as the id its page had (build.ts). */
const pageId = (key: string) => key.toLowerCase().replace(/[^a-z0-9-]/g, "-");

/** The page ids behind the suppress list, unless someone listed has one now. A bare name can be a LeetCode one. */
export const suppressedIds = (suppress: string[], listed: Set<string>): Set<string> =>
  new Set(suppress.flatMap((s) => [pageId(s), pageId(`lc:${s.replace(/^lc:/i, "")}`)]).filter((id) => !listed.has(id)));

/** Every address of the people Adarsh took off by hand (`reject_tiu`, the suppress list) who aren't listed now. */
export function removedPaths(manual: Manual, suppress: string[], listed: Set<string>): string[] {
  const ids = new Set([...(manual.reject_tiu ?? []), ...suppress].map(pageId));
  return [...ids]
    .filter((id) => id && !listed.has(id))
    .sort()
    .flatMap((id) => [`/u/${id}`, `/u/${id}/`, `/avatars/${id}-96.webp`, `/avatars/${id}-160.webp`, `/avatars/${id}-256.webp`]);
}

/** A GitHub username and the account it belongs to, by node id: the id survives a username change. */
export type Account = { login: string; id: string };

/**
 * Whose account each name on the private lists is. `known` is what the last build wrote down, and it wins: once they rename,
 * their old name may lead nowhere, or to someone else. A name Adarsh took off the lists is forgotten.
 */
export function removedAccounts(manual: Manual, suppress: string[], accounts: Account[], known: Record<string, string>): Record<string, string> {
  const idOf = new Map(accounts.map((a) => [a.login.toLowerCase(), a.id]));
  const names = [...(manual.reject_tiu ?? []), ...suppress].map((n) => n.toLowerCase());
  return Object.fromEntries(names.flatMap((n) => {
    const id = known[n] ?? idOf.get(n);
    return id ? [[n, id]] : [];
  }));
}

/** The private lists, with every other name the same accounts go by: a new username doesn't put anyone back on the board. */
export function withRenames(manual: Manual, suppress: string[], accounts: Account[], removed: Record<string, string>): { manual: Manual; suppress: string[] } {
  const all = (names: string[]) => {
    const ids = new Set(names.map((n) => removed[n.toLowerCase()]));
    return [...new Set([...names, ...accounts.filter((a) => ids.has(a.id)).map((a) => a.login.toLowerCase())])];
  };
  return { manual: manual.reject_tiu ? { ...manual, reject_tiu: all(manual.reject_tiu) } : manual, suppress: all(suppress) };
}
