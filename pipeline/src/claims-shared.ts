// Claim rules shared by the pipeline, the claim API and the settings page. No dependencies, safe in the browser.

export const DEPARTMENTS = [
  "CSE",
  "CSE (AI and ML)",
  "CSE (Data Science)",
  "CSE (Cyber Security)",
  "IT",
  "ECE",
  "EE",
  "Mechanical",
  "Civil",
  "BCA",
  "MCA",
  "B.Sc Computer Science",
  "M.Tech",
  "Other",
] as const;

/** The college this board is for, filled in for everyone who joins. */
export const COLLEGE = "Techno India University";

/** TIU however it is typed ("tiu", "Techno India University, West Bengal"), not the group's other colleges. */
export const isTiu = (college: string) => /^(tiu|techno india university)(?![a-z0-9])/i.test(college.trim());

const ORDINAL = ["1st", "2nd", "3rd", "4th"] as const;

/** The class that graduates at the end of the current academic year (TIU's year starts in July). */
export function finalYearClass(now = Date.now()): number {
  const d = new Date(now);
  return d.getUTCMonth() >= 6 ? d.getUTCFullYear() + 1 : d.getUTCFullYear();
}

/** "3rd" for someone graduating in two years; null once the class has passed. */
export function yearFromClass(classOf: number, now = Date.now()): string | null {
  const left = classOf - finalYearClass(now); // 0 = final year
  return left < 0 ? null : ORDINAL[Math.max(0, 3 - left)]!;
}

/** How many projects an owner can pick for their profile: as many as GitHub pins. */
export const MAX_PINS = 6;
const REPO_NAME = /^[A-Za-z0-9._-]{1,100}$/;

/** Picked repo names, in the order picked; null when it isn't such a list. */
export function cleanPins(v: unknown): string[] | null {
  if (!Array.isArray(v) || v.length > MAX_PINS) return null;
  if (!v.every((n): n is string => typeof n === "string" && REPO_NAME.test(n))) return null;
  return new Set(v.map((n) => n.toLowerCase())).size === v.length ? v : null;
}

/** The same from the database, where the list is kept as JSON. Anything unreadable is no picks. */
export function readPins(s: string | null | undefined): string[] {
  try {
    return (s && cleanPins(JSON.parse(s))) || [];
  } catch {
    return [];
  }
}

/** What a picked project's card says, kept beside the pick (web/migrations/0009). */
export type PinCard = { name: string; description: string | null; stars: number; lang: string | null; homepage: string | null };

const text = (v: unknown) => (typeof v === "string" && v ? v.slice(0, 400) : null);

/** The cards from the database; whatever doesn't look like one is left out. */
export function readCards(s: string | null | undefined): PinCard[] {
  try {
    const v: unknown = s ? JSON.parse(s) : null;
    if (!Array.isArray(v)) return [];
    return v.slice(0, MAX_PINS).flatMap((c: Record<string, unknown> | null) =>
      c && typeof c.name === "string" && REPO_NAME.test(c.name)
        ? [{ name: c.name, description: text(c.description), stars: Number(c.stars) || 0, lang: text(c.lang), homepage: typeof c.homepage === "string" && /^https?:\/\//.test(c.homepage) ? c.homepage : null }]
        : [],
    );
  } catch {
    return [];
  }
}

/** LinkedIn profile URLs only, normalised, without what the app adds when someone shares theirs; anything else is dropped. */
export function cleanLinkedIn(v: string | null): string | null {
  if (!v) return null;
  const m = v.trim().match(/^(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/in\/([A-Za-z0-9\-_%]{3,100})\/?(?:[?#].*)?$/i);
  return m ? `https://www.linkedin.com/in/${m[1]}` : null;
}

