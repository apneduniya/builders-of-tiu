/** The students page's index: everyone under the first letter of their name (pure, tested). */
export type Student = {
  id: string;
  name: string;
  claimed: boolean;
  /** shown when two people share a name, to tell them apart */
  handle: string | null;
};

/** The name to file under: styled letters made plain ("𝘙" is R) and leading symbols dropped ("_dev" is D). */
const plain = (name: string) =>
  name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/^[^\p{L}\p{N}]+/u, "")
    .toLowerCase();

const letterOf = (name: string) => {
  const c = plain(name).charAt(0).toUpperCase();
  return /^[A-Z]$/.test(c) ? c : "#";
};

export function aToZ(
  people: {
    id: string;
    name: string;
    claimed: boolean;
    github: string | null;
  }[],
): { letter: string; id: string; students: Student[] }[] {
  const same = new Map<string, number>();
  for (const p of people)
    same.set(plain(p.name), (same.get(plain(p.name)) ?? 0) + 1);
  const groups = new Map<string, Student[]>();
  const sorted = people.toSorted(
    (a, b) =>
      plain(a.name).localeCompare(plain(b.name), "en") ||
      a.id.localeCompare(b.id, "en"),
  );
  for (const p of sorted) {
    const letter = letterOf(p.name);
    const list = groups.get(letter) ?? [];
    list.push({
      id: p.id,
      name: p.name,
      claimed: p.claimed,
      handle: same.get(plain(p.name))! > 1 ? (p.github ?? p.id) : null,
    });
    groups.set(letter, list);
  }
  // names that start with a digit or another script go last
  return [...groups]
    .sort(([a], [b]) => (a === "#" ? 1 : b === "#" ? -1 : a < b ? -1 : 1))
    .map(([letter, students]) => ({
      letter,
      id: letter === "#" ? "other" : letter.toLowerCase(),
      students,
    }));
}
