// Making a profile someone's own: used by the consent page's callback and by the "Found you" page (functions/api/join.ts).
import { COLLEGE, isTiu } from "../../pipeline/src/claims-shared";
import {
  type ClaimIndex,
  type ClaimRow,
  CONSENT_VERSION,
  type Env,
} from "./core";

/** What a finished GitHub sign-in may do for the next 30 minutes: confirm this one account. Signed, never typed. */
export type Pass = { g: string; login: string; email?: string | null };

/** The profile id a GitHub username gets (the same rule as pipeline/src/build.ts). */
export const idFor = (login: string) =>
  login.toLowerCase().replace(/[^a-z0-9-]/g, "-");

/**
 * The profile this account would own: the one already listed, or a new one under its username. Null when that name
 * already belongs to a different GitHub account on the board (a username that changed hands).
 */
export function profileFor(
  index: ClaimIndex,
  who: Pass,
): { id: string; listed: boolean } | null {
  const own = index.byNode[who.g];
  if (own) return { id: own, listed: true };
  const id = idFor(who.login);
  return index.people[id] ? null : { id, listed: false };
}

/**
 * Saves the claim and gives it the next builder number. Someone the board doesn't list yet is also marked "joined",
 * which is what puts them on it (pipeline/src/claims.ts). Returns the row, or null when the profile is taken.
 */
export async function createClaim(
  env: Env,
  who: Pass,
  profile: { id: string; listed: boolean },
  about: { classOf: number | null; dept: string | null },
  college: string | null = null,
): Promise<ClaimRow | null> {
  const now = new Date().toISOString();
  // Only the call that made the claim touches the join request. A second press in an old tab must not: by then the board
  // may list them, and taking "joined" away would take them off it.
  const made =
    "EXISTS (SELECT 1 FROM claims WHERE github_id = ?1 AND claimed_at = ?2)";
  // one batch, so all of it is saved or none: a claim without its "joined" would never reach the board
  const saved = await env.DB.batch<ClaimRow>([
    env.DB.prepare(
      `INSERT INTO claims (github_id, person_id, login, claimed_at, consent_version, adult_confirmed_at, class_of, dept, hidden, v, updated_at, number, email)
     VALUES (?1, ?2, ?3, ?4, ?5, ?4, ?6, ?7, 0, ?9, ?4, (SELECT COALESCE(MAX(number), 0) + 1 FROM claims), ?8) ON CONFLICT DO NOTHING`,
    ).bind(
      who.g,
      profile.id,
      who.login,
      now,
      CONSENT_VERSION,
      about.classOf,
      about.dept,
      who.email ?? null,
      // a new one each time: a session from before they unclaimed must not fit the claim they make later
      Date.parse(now),
    ),
    profile.listed
      ? env.DB.prepare(
          `DELETE FROM join_requests WHERE github_id = ?1 AND ${made}`,
        ).bind(who.g, now)
      : env.DB.prepare(
          `INSERT INTO join_requests (github_id, login, class_of, dept, created_at, status, college) SELECT ?1, ?3, ?4, ?5, ?2, 'joined', ?6 WHERE ${made} ON CONFLICT(github_id) DO UPDATE SET login = ?3, class_of = ?4, dept = ?5, status = 'joined', college = ?6`,
        ).bind(who.g, now, who.login, about.classOf, about.dept, college),
    // also the second press of the button: the claim is there already, and it is theirs
    env.DB.prepare("SELECT * FROM claims WHERE github_id = ?1").bind(who.g),
  ]);
  return saved[2]?.results[0] ?? null;
}

export type Join = {
  classOf: number | null;
  dept: string | null;
  /** null for a listed profile, which isn't asked */
  college: string | null;
};

/** The form on the "Found you" page. A listed student may leave year and department for later. */
export function validateJoin(
  b: Record<string, unknown> | null,
  listed: boolean,
  departments: readonly string[],
  year = new Date().getUTCFullYear(),
): { ok: true; value: Join } | { ok: false; field: string; message: string } {
  const no = (field: string, message: string) =>
    ({ ok: false, field, message }) as const;
  if (!b) return no("body", "Send the form as JSON.");
  const typed =
    typeof b.college === "string" ? b.college.trim().replace(/\s+/g, " ") : "";
  if (!listed && (typed.length < 2 || typed.length > 80))
    return no("college", "Write your college's name.");
  const tiu = isTiu(typed);
  if (!listed && tiu && b.tiu !== true)
    return no("tiu", "Tick the box if you study at Techno India University.");
  if (b.adult !== true) return no("adult", "You need to be 18 or older.");
  const classOf = b.classOf ?? null;
  const dept = b.dept ?? null;
  if (classOf === null ? !listed : !validClass(classOf, year))
    return no("classOf", "Pick your graduating year.");
  if (
    dept === null
      ? !listed
      : typeof dept !== "string" || !departments.includes(dept)
  )
    return no("dept", "Pick your department.");
  return {
    ok: true,
    value: {
      classOf: classOf as number | null,
      dept: dept as string | null,
      college: listed ? null : tiu ? COLLEGE : typed,
    },
  };
}
const validClass = (v: unknown, year: number) =>
  typeof v === "number" && Number.isInteger(v) && v >= 2010 && v <= year + 6;
