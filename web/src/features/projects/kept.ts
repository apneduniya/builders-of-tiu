// What someone typed into the project form and hasn't sent, for when they come back to it: nothing can ask before the
// browser's Back button. It stays in this tab only, and goes once it is sent or they choose to leave without it.

/** One person's changes to one project. */
export const keptKey = (person: string, repo: string) =>
  `tiu:project-form:${person}:${repo.toLowerCase()}`;

const differs = (a: unknown, b: unknown) =>
  JSON.stringify(a) !== JSON.stringify(b);
const kindOf = (v: unknown) => (Array.isArray(v) ? "list" : typeof v);

/** The form as they left it: what they had changed, over what it says now. */
export function withKept<T extends object>(key: string, now: T): T {
  try {
    const kept = JSON.parse(sessionStorage.getItem(key) ?? "{}");
    const same = Object.entries(now).filter(
      // null: nothing picked yet, which only a word can take the place of
      ([k, v]) =>
        Object.hasOwn(kept, k) &&
        kindOf(kept[k]) === (v === null ? "string" : kindOf(v)),
    );
    return { ...now, ...Object.fromEntries(same.map(([k]) => [k, kept[k]])) };
  } catch {
    return now; // no storage here, or not ours
  }
}

/** Keeps what differs from `first`; when nothing does, there is nothing to keep. */
export function keep<T extends object>(key: string, first: T, now: T) {
  const changed = Object.entries(now).filter(([k, v]) =>
    differs(v, first[k as keyof T]),
  );
  if (!changed.length) return forget(key);
  try {
    sessionStorage.setItem(key, JSON.stringify(Object.fromEntries(changed)));
  } catch {
    // full or blocked: the form works as before
  }
}

export function forget(key: string) {
  try {
    sessionStorage.removeItem(key);
  } catch {}
}
