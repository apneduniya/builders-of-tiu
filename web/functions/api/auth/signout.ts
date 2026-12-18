// POST /api/auth/signout
import {
  type Ctx,
  error,
  json,
  sameOrigin,
  signOutCookies,
} from "../../../server/core";

export const onRequestPost = async ({ request }: Ctx) => {
  if (!sameOrigin(request))
    return error("origin", 403, "Use the button on the site.");
  return json({ ok: true }, 200, signOutCookies(request));
};
