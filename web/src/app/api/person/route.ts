import { claimIndex } from "@/lib/data";
import { personOf } from "@/lib/person-of";

// The Worker answers this address itself on the live site (functions/api/person.ts); this file is for wherever the site is
// served without it (dev, the browser tests).
export const dynamic = "force-dynamic";
export const GET = async (req: Request) =>
  Response.json(
    personOf(await claimIndex(), new URL(req.url).searchParams.get("id")),
  );
