// GET /api/person?id=…: what the site lists about one person, for the header, the settings and their own chip on the board.
// The same public facts as /claim-index.json, which is everyone: hundreds of people are a slow download for one name. It is
// read from the file every release brings with it, so nothing is drawn or kept per person. null when nobody has that id.

import { type Ctx, claimIndex, json } from "../../server/core";
import { personOf } from "../../src/lib/person-of";

export const onRequestGet = async ({ env, request }: Ctx) =>
  json(
    personOf(
      await claimIndex(env),
      new URL(request.url).searchParams.get("id"),
    ),
  );
