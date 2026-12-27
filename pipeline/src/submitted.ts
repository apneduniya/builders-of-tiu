// Projects people add themselves (ADR 0018): the rules shared by the form, the API, the pages and the pipeline. Safe in the browser.
import { piiIn } from "./pii";

/** What a project is for, in the order the gallery offers them. Each has an icon of its own (web: kind-part.ts). */
export const PROJECT_KINDS = {
  tools: "Tools",
  code: "Developer tools",
  ai: "AI",
  study: "Study",
  work: "Work and careers",
  money: "Money and Web3",
  shop: "Shopping",
  health: "Health",
  sport: "Sports and fitness",
  food: "Food",
  daily: "Everyday life",
  travel: "Travel",
  social: "Community",
  public: "Public good",
  nature: "Nature and farming",
  safety: "Safety",
  games: "Games",
  music: "Music and video",
  fun: "Fun and creative",
} as const;
export type ProjectKind = keyof typeof PROJECT_KINDS;
/** What it is for as someone said it: one of ours, or "other" with a tag in their own words. */
export type Tag = { kind: ProjectKind | "other"; tag: string | null };

/** Tags people typed that are one of ours by another name. A typed tag we take up later goes here, and old projects follow. */
const SAME: Record<string, ProjectKind> = {
  education: "study", learning: "study", "artificial intelligence": "ai", ml: "ai", "machine learning": "ai", security: "safety", cybersecurity: "safety",
  finance: "money", fintech: "money", crypto: "money", web3: "money", blockchain: "money", ecommerce: "shop", "e-commerce": "shop", fitness: "sport", sports: "sport",
  game: "games", gaming: "games", music: "music", video: "music", social: "social", "social media": "social", jobs: "work", careers: "work", productivity: "tools",
  agriculture: "nature", farming: "nature", environment: "nature", "dev tools": "code",
};
const plain = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
/** What a typed tag comes to. */
export function tagFor(typed: string): Tag {
  const p = plain(typed);
  const ours = (Object.keys(PROJECT_KINDS) as ProjectKind[]).find((k) => plain(PROJECT_KINDS[k]) === p) ?? (Object.hasOwn(SAME, p) ? SAME[p] : undefined);
  return ours ? { kind: ours, tag: null } : { kind: "other", tag: typed };
}
/** Names a tag in the page's address and its CSS: only letters, digits and dashes. */
export const tagKey = ({ kind, tag }: Tag) => (kind === "other" ? `x-${plain(tag ?? "").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "other"}` : kind);
export const tagName = ({ kind, tag }: Tag) => (kind === "other" ? (tag ?? "Other") : PROJECT_KINDS[kind]);

/** What the gallery says of a project its maker hasn't written about: from our own list or from pick.ts. */
export type Intro = { kind: ProjectKind; does: string };
/** The projects with what pick.ts said of the ones that go in. */
export const withIntros = <P extends object>(projects: Record<string, P>, picks: Record<string, { intro: Intro | null }>): Record<string, P & { intro?: Intro }> =>
  Object.fromEntries(Object.entries(projects).map(([k, p]) => [k, picks[k]?.intro ? { ...p, intro: picks[k].intro } : p]));

/** Who a maker can say they are looking for. */
export const ROLES = ["Design", "Frontend", "Backend", "Mobile", "AI", "Writing"] as const;
export type Role = (typeof ROLES)[number];

export const MOST = { name: 40, does: 50, about: 700, shots: 4, link: 300, tag: 20 } as const;

/** What someone says about their project. */
export type Said = {
  name: string;
  /** what it does, in one line */
  does: string;
  kind: Tag["kind"];
  /** in their own words, when it is none of ours */
  tag: string | null;
  live: string;
  about: string | null;
  demo: string | null;
  looking: Role[];
  /** files in /uploads, the first one leads; with none, the picture is taken from the live site */
  shots: string[];
};
/** The same as the site keeps it, with what GitHub says of the repo. */
export type Submitted = Said & {
  /** owner/name, as GitHub spells it */
  repo: string;
  /** the site's id of who added it */
  person: string;
  stars: number;
  lang: string | null;
  added: string;
};
/** One its maker took down: it isn't shown, even if we had picked it. */
export type TakenDown = { repo: string; person: string; off: true };
export type Entry = Submitted | TakenDown;
export const isOff = (e: Entry): e is TakenDown => "off" in e;

export const REPO = /^[A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100}$/;
/** `<person>-<random>.webp`, made by the API and never by a browser. */
export const UPLOAD = /^[a-z0-9-]{1,60}-[a-z0-9]{16}\.(webp|jpg)$/;

/** https only, a real host name, and nothing hidden in it. */
export function cleanLink(v: unknown): string | null {
  if (typeof v !== "string" || v.length > MOST.link) return null;
  const s = v.trim();
  const full = /^[a-z][a-z0-9+.-]*:/i.test(s) ? s : `https://${s}`;
  if (!URL.canParse(full)) return null;
  const u = new URL(full);
  if (u.protocol === "http:") u.protocol = "https:";
  if (u.protocol !== "https:" || u.username || u.password || u.port) return null;
  // no addresses by number, and no names that only mean something on one machine
  if (!/^(?=.{4,253}$)([a-z0-9-]+\.)+[a-z][a-z0-9-]*[a-z0-9]$/i.test(u.hostname) || /\.(local|localhost|internal|test|invalid|home|lan)$/i.test(u.hostname)) return null;
  return u.toString();
}

/** A YouTube or Loom video, in one form. */
export function cleanDemo(v: string): string | null {
  const s = v.trim();
  const yt = s.match(/^(?:https?:\/\/)?(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:[^\s#]*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})(?![\w-])/i)?.[1];
  if (yt) return `https://www.youtube.com/watch?v=${yt}`;
  const loom = s.match(/^(?:https?:\/\/)?(?:www\.)?loom\.com\/share\/([0-9a-f]{32})(?![0-9a-f])/i)?.[1];
  return loom ? `https://www.loom.com/share/${loom.toLowerCase()}` : null;
}

export type Field = keyof Said;
type Checked = { ok: true; value: Said } | { ok: false; field: Field; message: string };

/** One line of someone's words: control characters and odd spaces out. */
const oneLine = (v: unknown) => (typeof v === "string" ? v.replace(/[\p{Cc}\p{Cf}\s]+/gu, (m) => (/\u200d/.test(m) ? m : " ")).trim() : "");
const lines = (v: unknown) =>
  typeof v === "string"
    ? v.replace(/\r\n?/g, "\n").split("\n").map(oneLine).join("\n").replace(/\n{3,}/g, "\n\n").trim()
    : "";

export function cleanProject(v: unknown): Checked {
  const o = (v && typeof v === "object" && !Array.isArray(v) ? v : {}) as Record<string, unknown>;
  const no = (field: Field, message: string): Checked => ({ ok: false, field, message });
  const name = oneLine(o.name);
  if (!name) return no("name", "Give it a name.");
  if (name.length > MOST.name) return no("name", `Keep the name to ${MOST.name} letters.`);
  const does = oneLine(o.does).replace(/\.$/, "");
  if (does.length < 8) return no("does", "Say what it does in a few words.");
  if (does.length > MOST.does) return no("does", `Keep it to ${MOST.does} letters, so it fits one line.`);
  const live = cleanLink(o.live);
  if (!live) return no("live", "Use the address people open it at, like https://your-project.vercel.app.");
  if (typeof o.kind !== "string" || (o.kind !== "other" && !Object.hasOwn(PROJECT_KINDS, o.kind))) return no("kind", "Pick what it is for.");
  const typed = o.kind === "other" ? oneLine(o.tag) : "";
  if (o.kind === "other" && (typed.length < 2 || !/^\p{L}[\p{L}\p{M}\p{N} &+-]*$/u.test(typed))) return no("tag", "Write a tag in a word or two, only letters and numbers.");
  if (typed.length > MOST.tag) return no("tag", `Keep the tag to ${MOST.tag} letters.`);
  const { kind, tag } = o.kind === "other" ? tagFor(typed) : { kind: o.kind as ProjectKind, tag: null };
  const about = lines(o.about) || null;
  if (about && about.length > MOST.about) return no("about", `Keep this to ${MOST.about} letters.`);
  const demo = oneLine(o.demo) || null;
  const video = demo && cleanDemo(demo);
  if (demo && !video) return no("demo", "Paste a YouTube or Loom link.");
  for (const [field, text] of [["name", name], ["does", does], ["about", about], ["tag", typed]] as const) {
    const found = text && piiIn(text);
    if (found) return no(field, `Leave out the ${found.split(":")[0]}: everyone can read this.`);
  }
  const looking = o.looking === undefined ? [] : o.looking;
  if (!Array.isArray(looking) || !looking.every((r) => (ROLES as readonly unknown[]).includes(r))) return no("looking", "Pick from the list.");
  const shots = o.shots === undefined ? [] : o.shots;
  if (!Array.isArray(shots) || shots.length > MOST.shots || !shots.every((s) => typeof s === "string" && UPLOAD.test(s))) return no("shots", `Up to ${MOST.shots} pictures.`);
  return {
    ok: true,
    value: { name, does, kind, tag, live, about, demo: video || null, looking: ROLES.filter((r) => looking.includes(r)), shots: [...new Set(shots as string[])] },
  };
}

/** What the database holds for one project (web/migrations/0010). */
export type ProjectRow = { repo: string; person_id: string; data: string | null; off: number; added_at: string };

/** A row as the pages and the pipeline use it; one that can't be read is left out. */
export function readEntry(r: ProjectRow): Entry[] {
  let d: (Partial<Submitted> & { full?: unknown }) | null = null;
  try {
    d = r.data ? JSON.parse(r.data) : null;
  } catch {}
  const repo = typeof d?.full === "string" && REPO.test(d.full) ? d.full : r.repo;
  if (r.off) return [{ repo, person: r.person_id, off: true }];
  const said = cleanProject(d);
  if (!said.ok) return [];
  return [{ ...said.value, repo, person: r.person_id, stars: Number(d?.stars) || 0, lang: typeof d?.lang === "string" ? d.lang : null, added: r.added_at }];
}
