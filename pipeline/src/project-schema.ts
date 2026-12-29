// What a project may say (ADR 0018): one schema for the form while someone types, for the API before it saves, and for whoever
// reads the row again. The browser's check is a help; the API's is the one that counts.
import { z } from "zod";
import { piiIn } from "./pii";
import { cleanDemo, cleanLink, MOST, PROJECT_KINDS, type ProjectKind, REPO, ROLES, type Entry, type Said, type Submitted, tagFor, UPLOAD } from "./submitted";

export type Field = keyof Said;
export type Problems = Partial<Record<Field, string>>;
export type Checked = { ok: true; value: Said } | { ok: false; errors: Problems };

/** One line of someone's words: control characters and odd spaces out. The joiners stay: emoji are made with one, and Bengali and
 *  Hindi words are spelled with both. */
export const oneLine = (v: string) => v.replace(/[\p{Cc}\p{Cf}\s]+/gu, (m) => m.replace(/[^\u200c\u200d]+/g, " ")).trim();
const lines = (v: string) => v.replace(/\r\n?/g, "\n").split("\n").map(oneLine).join("\n").replace(/\n{3,}/g, "\n\n").trim();

const isPublic = (text: string, ctx: z.RefinementCtx) => {
  const found = text && piiIn(text);
  if (found) ctx.addIssue({ code: "custom", message: `Leave out the ${found.split(":")[0]}: everyone can read this.` });
};
/** Text that isn't there is empty text; anything that isn't text is refused with the same words. */
const text = (message: string) => z.string({ invalid_type_error: message, required_error: message });
const optional = (message: string) => text(message).nullish().transform((v) => v ?? "");

const NAME = "Give it a name.";
const DOES = "Say what it does in a few words.";
const LIVE = "Use the address people open it at, like https://your-project.vercel.app.";
const KIND = "Pick what it is for.";
const TAG = "Write a tag in a word or two, only letters and numbers.";
const DEMO = "Paste a YouTube or Loom link.";
const SHOTS = `Up to ${MOST.shots} pictures.`;

const Fields = z.object({
  name: text(NAME)
    .transform(oneLine)
    .pipe(z.string().min(1, NAME).max(MOST.name, `Keep the name to ${MOST.name} letters.`).superRefine(isPublic)),
  does: text(DOES)
    .transform((v) => oneLine(v).replace(/\.$/, ""))
    .pipe(z.string().min(8, DOES).max(MOST.does, `Keep it to ${MOST.does} letters, so it fits one line.`).superRefine(isPublic)),
  live: text(LIVE).transform((v, ctx) => {
    const link = cleanLink(v);
    if (link) return link;
    ctx.addIssue({ code: "custom", message: LIVE });
    return z.NEVER;
  }),
  kind: z.enum([...(Object.keys(PROJECT_KINDS) as [ProjectKind]), "other"], { errorMap: () => ({ message: KIND }) }),
  about: optional("Write this as text.")
    .transform(lines)
    .pipe(z.string().max(MOST.about, `Keep this to ${MOST.about} letters.`).superRefine(isPublic))
    .transform((v) => v || null),
  demo: optional(DEMO).transform((v, ctx) => {
    const typed = oneLine(v);
    const video = typed ? cleanDemo(typed) : null;
    if (typed && !video) ctx.addIssue({ code: "custom", message: DEMO });
    return video;
  }),
  looking: z
    .array(z.enum(ROLES), { errorMap: () => ({ message: "Pick from the list." }) })
    .default([])
    .transform((v) => ROLES.filter((r) => v.includes(r))),
  shots: z
    .array(z.string().regex(UPLOAD, "Add the pictures again."), { invalid_type_error: SHOTS })
    .max(MOST.shots, SHOTS)
    .default([])
    .transform((v) => [...new Set(v)]),
});
/** Asked for only with "other", so it is checked beside the rest: zod would keep quiet about it until all else is right. */
const OwnTag = text(TAG)
  .transform(oneLine)
  .pipe(
    z
      .string()
      .min(2, TAG)
      .max(MOST.tag, `Keep the tag to ${MOST.tag} letters.`)
      .regex(/^\p{L}[\p{L}\p{M}\p{N} &+-]*$/u, TAG)
      .superRefine(isPublic),
  );

/** Tidied and ready to keep, or what is wrong with every field that is. */
export function cleanProject(v: unknown): Checked {
  const said = Fields.safeParse(v && typeof v === "object" ? v : {});
  const o = (v ?? {}) as { kind?: unknown; tag?: unknown };
  const tag = o.kind === "other" ? OwnTag.safeParse(o.tag) : null;
  const errors: Problems = {};
  for (const i of said.error?.issues ?? []) errors[i.path[0] as Field] ??= i.message;
  if (tag?.error) errors.tag = tag.error.issues[0]!.message;
  if (!said.success || Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { ...said.data, ...(tag?.success ? tagFor(tag.data) : { kind: said.data.kind, tag: null }) } };
}

/** What the database holds for one project (web/migrations/0010). */
export type ProjectRow = { repo: string; github_id: string; person_id: string; data: string | null; off: number; added_at: string };

/**
 * A row as the pages and the pipeline use it; one that can't be read is left out. `byNode` has everyone's page by GitHub id:
 * the page in the row is the one its maker had when they added it, and it moves when they change their username.
 */
export function readEntry(r: ProjectRow, byNode: Record<string, string> = {}): Entry[] {
  const person = byNode[r.github_id] ?? r.person_id;
  let d: (Partial<Submitted> & { full?: unknown }) | null = null;
  try {
    d = r.data ? JSON.parse(r.data) : null;
  } catch {}
  const repo = typeof d?.full === "string" && REPO.test(d.full) ? d.full : r.repo;
  if (r.off) return [{ repo, person, off: true }];
  const said = cleanProject(d);
  if (!said.ok) return [];
  return [{ ...said.value, repo, person, stars: Number(d?.stars) || 0, lang: typeof d?.lang === "string" ? d.lang : null, added: r.added_at }];
}
