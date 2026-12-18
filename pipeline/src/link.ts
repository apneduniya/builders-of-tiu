// Identity linking and TIU affiliation. Pure functions; every result carries its evidence (ADR 0002).

export type Confidence = "certain" | "high" | "medium" | "low";
export type Claim = { value: string; confidence: Confidence; evidence: string };

const rank: Record<Confidence, number> = { low: 0, medium: 1, high: 2, certain: 3 };
export const atLeast = (c: Confidence, min: Confidence) => rank[c] >= rank[min];
export const best = (claims: Claim[]): Claim | undefined =>
  [...claims].sort((a, b) => rank[b.confidence] - rank[a.confidence])[0];

// leetcode.com/u/name, leetcode.com/name, leetcode.cn excluded on purpose (different site)
const LC_RE = /leetcode\.com\/(?:u\/)?([A-Za-z0-9_-]{2,40})\/?(?=[\s)"'\]>#?]|$)/g;
const LC_RESERVED = new Set([
  "problems", "contest", "discuss", "explore", "problemset", "studyplan", "accounts", "assessment", "subscribe",
  "graphql", "static", "card", "api", "tag", "list", "u", "progress", "profile", "interview", "store", "jobs",
]);
const LI_RE = /linkedin\.com\/in\/([A-Za-z0-9_%-]{3,100})\/?/gi;

export function findLeetCodeUsernames(text: string): string[] {
  const out = new Set<string>();
  for (const m of text.matchAll(LC_RE)) {
    const u = m[1]!;
    if (!LC_RESERVED.has(u.toLowerCase())) out.add(u);
  }
  // badge services: leetcard.jacoblin.cool/<user>, leetcode-stats-api, leetcode-badge
  for (const m of text.matchAll(/leetcard\.jacoblin\.cool\/([A-Za-z0-9_-]{2,40})/g)) out.add(m[1]!);
  for (const m of text.matchAll(/leetcode[-a-z.]*\.(?:vercel\.app|herokuapp\.com)\/[^\s"')]*?(?:username=|\/)([A-Za-z0-9_-]{2,40})/gi))
    if (!LC_RESERVED.has(m[1]!.toLowerCase())) out.add(m[1]!);
  return [...out];
}

export function findLinkedIn(text: string): string[] {
  const out = new Set<string>();
  for (const m of text.matchAll(LI_RE)) out.add(decodeURIComponent(m[1]!).replace(/\/$/, "").toLowerCase());
  return [...out];
}

export const linkedInUrl = (slug: string) => `https://www.linkedin.com/in/${slug}`;

// Hosts that are social profiles or link hubs, not a portfolio. X/Instagram are never shown (PRD); link hubs can lead there.
const NOT_PORTFOLIO =
  /(^|\.)(x\.com|twitter\.com|instagram\.com|facebook\.com|fb\.com|threads\.net|linkedin\.com|github\.com|leetcode\.com|youtube\.com|youtu\.be|t\.me|wa\.me|whatsapp\.com|discord\.(gg|com)|linktr\.ee|bio\.link|beacons\.ai|bit\.ly|tinyurl\.com|medium\.com|codeforces\.com|codechef\.com|hackerrank\.com|geeksforgeeks\.org|kaggle\.com|gmail\.com)$/i;

/** The person's own website from their public GitHub profile, as a clean https URL, or null if it isn't a portfolio. */
export function portfolioUrl(raw: string | null | undefined): string | null {
  const t = raw?.trim();
  if (!t || /\s|@/.test(t)) return null;
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`);
  } catch {
    return null;
  }
  const host = u.hostname.toLowerCase().replace(/^www\./, "");
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(host) || NOT_PORTFOLIO.test(host) || /^(localhost|\d+\.\d+\.\d+\.\d+)$/.test(host)) return null;
  u.protocol = "https:";
  u.hash = "";
  u.search = "";
  return u.toString().replace(/\/$/, "");
}

// ---- TIU affiliation ----
// "Techno India University" is distinct from other Techno India group colleges (TMSL, TIG, Techno India Batanagar...).
const TIU_RE = /techno\s*india\s*univ(?:ersity)?|\bTIU\b(?=[^\n]{0,40}(?:kolkata|salt\s*lake|west\s*bengal|sector\s*v))|technoindiauniversity/i;
const OTHER_TECHNO = /techno\s*main|tmsl|techno\s*international|techno\s*india\s*(?:college|batanagar|hooghly|group)|\bTIG\b/i;

export function tiuFromText(text: string | null | undefined, source: string): Claim | null {
  if (!text) return null;
  if (TIU_RE.test(text) && !(OTHER_TECHNO.test(text) && !/techno\s*india\s*univ/i.test(text)))
    return { value: "TIU", confidence: "high", evidence: `${source} mentions Techno India University` };
  return null;
}

export const TIU_ORGS = new Set(["gdg-on-campus-tiu", "gdg-tiu", "gdgoncampustiu"]);

export function tiuFromOrgs(orgs: string[]): Claim | null {
  const hit = orgs.find((o) => TIU_ORGS.has(o.toLowerCase()));
  return hit ? { value: "TIU", confidence: "high", evidence: `member of the ${hit} GitHub org` } : null;
}

// ---- cross-platform checks ----
export function githubLoginFromUrl(url: string | null | undefined): string | null {
  const m = url?.match(/github\.com\/([A-Za-z0-9-]{1,39})\/?$/i);
  return m ? m[1]!.toLowerCase() : null;
}

export function normName(s: string | null | undefined) {
  return (s ?? "").toLowerCase().replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();
}

/** Same person on GitHub and LeetCode? Returns the strongest evidence found. */
export function linkGitHubLeetCode(args: {
  ghLogin: string;
  ghName: string | null;
  ghLinkedIn: string[];
  foundIn: "readme" | "bio" | "website" | "seed" | "manual" | "guess";
  lcUsername: string;
  lcGithubUrl: string | null;
  lcLinkedinUrl: string | null;
  lcRealName: string | null;
}): Claim {
  const lcGh = githubLoginFromUrl(args.lcGithubUrl);
  if (args.foundIn === "manual") return { value: args.lcUsername, confidence: "certain", evidence: "confirmed by hand" };
  if (lcGh === args.ghLogin.toLowerCase())
    return { value: args.lcUsername, confidence: "high", evidence: "LeetCode profile links back to this GitHub" };
  if (args.foundIn !== "seed" && args.foundIn !== "guess")
    return { value: args.lcUsername, confidence: "high", evidence: `GitHub ${args.foundIn} links to this LeetCode` };
  const lcLi = findLinkedIn(args.lcLinkedinUrl ?? "");
  if (lcLi.length && lcLi.some((s) => args.ghLinkedIn.includes(s)))
    return { value: args.lcUsername, confidence: "high", evidence: "both link to the same LinkedIn" };
  const sameName = normName(args.ghName) && normName(args.ghName) === normName(args.lcRealName);
  if (args.lcUsername.toLowerCase() === args.ghLogin.toLowerCase() && sameName)
    return { value: args.lcUsername, confidence: "medium", evidence: "same username and same real name" };
  return { value: args.lcUsername, confidence: "low", evidence: args.foundIn === "guess" ? "same username only" : "only suggested by a seed list" };
}

// ---- student or graduate ----
export type Status = { status: "student" | "graduate" | "unknown"; classOf: number | null; evidence: string };

// Words that put someone in the present tense at college. They beat any year we might misread.
const STUDYING = /\b(currently|presently)\s+(studying|pursuing|enrolled)|\bI(?:'| a)m\s+(?:currently\s+)?(?:studying|pursuing)|\bstudying\s+(?:at|in|B\.?\s?Tech|BCA|MCA|B\.?Sc|M\.?Tech)\b|\bpursuing\b|\b(1st|2nd|3rd|4th|first|second|third|final)[- ]year\b|\bstudent\b|\bundergrad|\bsophomore|\bfresher\b/i;
const DEGREE = "(?:TIU|Techno\\s*India|B\\.?\\s?Tech|BCA|MCA|B\\.?Sc|M\\.?Tech|M\\.?Sc|CSE|IT|ECE|EE|university|college)";

/** Has this class finished? Indian degrees end around June, so the current year's class counts as graduated from July. */
function finished(year: number, now: number) {
  const d = new Date(now);
  return year < d.getUTCFullYear() || (year === d.getUTCFullYear() && d.getUTCMonth() >= 6);
}
const fullYear = (y: string) => {
  const n = y.replace(/['’]/g, "");
  return Number(n.length === 2 ? `20${n}` : n);
};

/**
 * Student or graduate, from the person's own words. The GitHub account's age is deliberately not used: many
 * students open GitHub at school (18 Dec 2026: it mislabelled current students as graduates).
 */
export function studentStatus(texts: (string | null | undefined)[], _accountCreated?: string, now = Date.now()): Status {
  const t = texts.filter(Boolean).join(" \n ");
  if (/\b(alumn(us|a|i)|graduated|graduate of|ex[- ]?tiu|former student|passed out)\b/i.test(t))
    return { status: "graduate", classOf: null, evidence: "profile says graduate/alumni" };
  // a year only counts when it sits next to a degree or the university (school years in a README don't)
  const near = (re: string) => new RegExp(`${DEGREE}[^\\n]{0,40}?${re}|${re}[^\\n]{0,25}?${DEGREE}`, "i");
  const range = t.match(near("\\b(20[12]\\d)\\s*[-–—]\\s*((?:20)?[2-3]\\d)\\b")) ?? t.match(near("\\b(20[12]\\d)\\s+to\\s+(20[2-3]\\d)\\b"));
  const classOf =
    t.match(/\b(?:class|batch)\s+of\s+['’]?(20[2-3]\d|[2-3]\d)\b/i) ??
    t.match(new RegExp(`${DEGREE}\\W{0,3}['’]((?:20)?[2-3]\\d)\\b`, "i"));
  const endRaw = range ? (range[2] ?? range[4] ?? null) : classOf ? classOf[1]! : null;
  const year = endRaw ? fullYear(endRaw) : null;
  if (STUDYING.test(t)) return { status: "student", classOf: year && !finished(year, now) ? year : null, evidence: "profile says they're studying" };
  if (year) {
    return finished(year, now)
      ? { status: "graduate", classOf: year, evidence: `profile gives class of ${year}` }
      : { status: "student", classOf: year, evidence: `profile gives class of ${year}` };
  }
  // a job, unless the "employer" is the university itself ("Electrical engineer at Techno India University" is a branch)
  if (/\b(SDE|software engineer|engineer at|developer at|analyst at|working at|worked at)\b(?![^\n]{0,25}(techno india|\bTIU\b))/i.test(t))
    return { status: "graduate", classOf: null, evidence: "profile shows a job (likely graduate)" };
  return { status: "unknown", classOf: null, evidence: "no signal; ranked as a student" };
}
