// POST /api/me/picture: one picture of a project, already made small by the page. Kept in the data bucket (server/pictures.ts).
import {
  type Ctx,
  claimWithin,
  error,
  json,
  sameOrigin,
  signedSession,
} from "../../../server/core";
import { bytes, pictureOf } from "../../../server/projects";

const MOST_BYTES = 1_500_000;

export const onRequestPost = async ({ request, env }: Ctx) => {
  if (!sameOrigin(request))
    return error("origin", 403, "Use the form on the site.");
  const s = await signedSession(env, request);
  const { c, busy } = await claimWithin(env, s, "picture", 40);
  if (!c) return error("signed-out", 401, "Sign in again to add pictures.");
  if (busy)
    return error("busy", 429, "Too many pictures. Try again in an hour.");
  const file = await bytes(request, MOST_BYTES);
  if (!file) return error("large", 413, "That picture is too large.");
  const p = pictureOf(file);
  if (!p) return error("type", 415, "Use a photo or a screenshot.");
  // the form makes them 1600 by 1000 at most; a tiny file that unfolds to a huge picture would freeze visitors' browsers
  if (!p.width || !p.height || p.width > 1600 || p.height > 1000)
    return error("size", 415, "Add that picture with the form on the site.");
  const { type } = p;
  const random = [...crypto.getRandomValues(new Uint8Array(16))]
    .map((x) => "abcdefghijklmnopqrstuvwxyz012345"[x % 32])
    .join("");
  const name = `${c.person_id}-${random}.${type}`;
  await env.DATA.put(`uploads/${name}`, file, {
    httpMetadata: {
      contentType: type === "webp" ? "image/webp" : "image/jpeg",
    },
  });
  return json({ name });
};
