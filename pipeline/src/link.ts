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
  // badge services: leetcard.jacoblin.cool/<user>, leetcode-stats-api.herokuapp.com/<user>, leetcode-badge.vercel.app/api/users/<user>
  for (const m of text.matchAll(/leetcard\.jacoblin\.cool\/([A-Za-z0-9_-]{2,40})/g)) out.add(m[1]!);
  for (const m of text.matchAll(/(leetcode[-a-z0-9.]*)\.(?:vercel\.app|herokuapp\.com)\/([^\s"')>\]]*)/gi)) {
    const named = m[2]!.match(/[?&]username=([A-Za-z0-9_-]{2,40})/i)?.[1];
    const parts = m[2]!.split(/[?#]/)[0]!.split("/").filter(Boolean);
    // a single word can be a page of someone's own app, unless the service is known to take a name there
    const user = named ?? (parts.length > 1 || /^leetcode-stats-api$/i.test(m[1]!) ? parts.find((x) => /^[A-Za-z0-9_-]{2,40}$/.test(x) && !LC_RESERVED.has(x.toLowerCase()) && !/^(users?|badges?|stats|v\d)$/i.test(x)) : undefined);
    if (user) out.add(user);
  }
  return [...out];
}

export function findLinkedIn(text: string): string[] {
  const out = new Set<string>();
  for (const m of text.matchAll(LI_RE)) {
    let decoded: string;
    try {
      decoded = decodeURIComponent(m[1]!);
    } catch {
      // A malformed percent sequence (e.g. a stray `%` in a README) must not crash fetching the whole profile.
      continue;
    }
    const slug = decoded.replace(/\/$/, "").toLowerCase();
    // README templates nobody filled in: linkedin.com/in/your-link, /in/your-username
    if (!/^(your|my)-?_?(link|linkedin|username|name|profile|id)$|^(username|yourusername)$/.test(slug)) out.add(slug);
  }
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

// ---- graduating class ----
export type ClassOf = { classOf: number | null; evidence: string };

const DEGREE = "(?:TIU|Techno\\s*India|B\\.?\\s?Tech|BCA|MCA|B\\.?Sc|M\\.?Tech|M\\.?Sc|CSE|IT|ECE|EE|university|college)";
const fullYear = (y: string) => {
  const n = y.replace(/['’]/g, "");
  return Number(n.length === 2 ? `20${n}` : n);
};

/**
 * The graduating class, from the person's own words. Everyone is ranked the same way whatever their year;
 * this only feeds the year shown on the profile.
 */
export function classFromText(texts: (string | null | undefined)[]): ClassOf {
  const t = texts.filter(Boolean).join(" \n ");
  // a year only counts when it sits next to a degree or the university (school years in a README don't)
  const near = (re: string) => new RegExp(`${DEGREE}[^\\n]{0,40}?${re}|${re}[^\\n]{0,25}?${DEGREE}`, "i");
  const range = t.match(near("\\b(20[12]\\d)\\s*[-–—]\\s*((?:20)?[2-3]\\d)\\b")) ?? t.match(near("\\b(20[12]\\d)\\s+to\\s+(20[2-3]\\d)\\b"));
  const classOf =
    t.match(/\b(?:class|batch)\s+of\s+['’]?(20[2-3]\d|[2-3]\d)\b/i) ??
    t.match(new RegExp(`${DEGREE}\\W{0,3}['’]((?:20)?[2-3]\\d)\\b`, "i"));
  const endRaw = range ? (range[2] ?? range[4] ?? null) : classOf ? classOf[1]! : null;
  const year = endRaw ? fullYear(endRaw) : null;
  return year ? { classOf: year, evidence: `profile gives class of ${year}` } : { classOf: null, evidence: "no class year" };
}
