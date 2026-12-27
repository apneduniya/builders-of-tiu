// What someone may send about a project: the comment box checks it while they type, the API before it saves (ADR 0019).
import { z } from "zod";
import { piiIn } from "./pii";
import { REPO } from "./submitted";
import { LONGEST, NOTES, type Note } from "./talk";

const EMPTY = "Write something first.";
const NOT_HERE = "That project isn't here.";
const ID = z.string().regex(/^[a-z0-9]{16}$/, "That comment isn't here.");
const Repo = z.string({ errorMap: () => ({ message: NOT_HERE }) }).max(140).regex(REPO, NOT_HERE);

/** Their words, tidied: no control characters or odd spaces, and at most one empty line together. */
export const Text = z
  .string({ required_error: EMPTY, invalid_type_error: EMPTY })
  .transform((v) =>
    v
      .replace(/\r\n?/g, "\n")
      .split("\n")
      .map((l) => l.replace(/[\p{Cc}\p{Cf}\s]+/gu, (m) => (/\u200d/.test(m) ? m : " ")).trim())
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      // letters buried under a pile of accents run over the lines around them
      .replace(/(\p{M}{4})\p{M}+/gu, "$1")
      .trim(),
  )
  .pipe(
    z
      .string()
      .min(2, EMPTY)
      .max(LONGEST, `Keep it to ${LONGEST} letters.`)
      .superRefine((text, ctx) => {
        const found = piiIn(text);
        if (found) ctx.addIssue({ code: "custom", message: `Leave out the ${found.split(":")[0]}: everyone can read this.` });
      }),
  );

export const NewComment = z.object({ repo: Repo, /** the comment it answers */ parent: ID.nullish().transform((v) => v ?? null), text: Text }).strict();
export const Cheer = z.object({ repo: Repo, on: z.boolean(), note: z.enum(Object.keys(NOTES) as [Note]).nullish().transform((v) => v ?? null) }).strict();
export const Report = z.object({ id: ID }).strict();

/** What is wrong with it, in words for whoever sent it. */
export const wrongWith = (e: z.ZodError) => ({ field: String(e.issues[0]?.path[0] ?? "form"), message: e.issues[0]?.message ?? "That didn't work." });
