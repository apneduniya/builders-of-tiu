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

const ORDINAL = ["1st", "2nd", "3rd", "4th"] as const;

/** The class that graduates at the end of the current academic year (TIU's year starts in July). */
export function finalYearClass(now = Date.now()): number {
  const d = new Date(now);
  return d.getUTCMonth() >= 6 ? d.getUTCFullYear() + 1 : d.getUTCFullYear();
}

/** "3rd" for someone graduating in two years; graduate once the class has passed. */
export function yearFromClass(classOf: number, now = Date.now()): { status: "student" | "graduate"; year: string | null } {
  const left = classOf - finalYearClass(now); // 0 = final year
  if (left < 0) return { status: "graduate", year: null };
  return { status: "student", year: ORDINAL[Math.max(0, 3 - left)]! };
}

/** LinkedIn profile URLs only, normalised; anything else is dropped. */
export function cleanLinkedIn(v: string | null): string | null {
  if (!v) return null;
  const m = v.trim().match(/^(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/in\/([A-Za-z0-9\-_%]{3,100})\/?$/i);
  return m ? `https://www.linkedin.com/in/${m[1]}` : null;
}

