// Projects people add themselves (ADR 0018): the rules shared by the form, the API, the pages and the pipeline. Safe in the browser.
import { piiIn } from "./pii";

/** What a project is for, in the order the gallery offers them. */
export const PROJECT_KINDS = {
  tools: "Tools",
  health: "Health",
  money: "Money and Web3",
  daily: "Everyday life",
  public: "Public good",
  study: "Study",
  fun: "Fun and creative",
} as const;
export type ProjectKind = keyof typeof PROJECT_KINDS;

/** Who a maker can say they are looking for. */
export const ROLES = ["Design", "Frontend", "Backend", "Mobile", "AI", "Writing"] as const;
export type Role = (typeof ROLES)[number];

export const MOST = { name: 40, does: 50, about: 700, shots: 4, link: 300 } as const;

/** What someone says about their project. */
export type Said = {
  name: string;
  /** what it does, in one line */
  does: string;
  kind: ProjectKind;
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
  if (typeof o.kind !== "string" || !Object.hasOwn(PROJECT_KINDS, o.kind)) return no("kind", "Pick what it is for.");
  const about = lines(o.about) || null;
  if (about && about.length > MOST.about) return no("about", `Keep this to ${MOST.about} letters.`);
  const demo = oneLine(o.demo) || null;
  const video = demo && cleanDemo(demo);
  if (demo && !video) return no("demo", "Paste a YouTube or Loom link.");
  for (const [field, text] of [["name", name], ["does", does], ["about", about]] as const) {
    const found = text && piiIn(text);
    if (found) return no(field, `Leave out the ${found.split(":")[0]}: everyone can read this.`);
  }
  const looking = o.looking === undefined ? [] : o.looking;
  if (!Array.isArray(looking) || !looking.every((r) => (ROLES as readonly unknown[]).includes(r))) return no("looking", "Pick from the list.");
  const shots = o.shots === undefined ? [] : o.shots;
  if (!Array.isArray(shots) || shots.length > MOST.shots || !shots.every((s) => typeof s === "string" && UPLOAD.test(s))) return no("shots", `Up to ${MOST.shots} pictures.`);
  return {
    ok: true,
    value: { name, does, kind: o.kind as ProjectKind, live, about, demo: video || null, looking: ROLES.filter((r) => looking.includes(r)), shots: [...new Set(shots as string[])] },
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
