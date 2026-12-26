import { claimIndex } from "@/lib/data";
import { drawnFrom, LISTS } from "@/lib/release";

// Static file at build: the claim API (functions/api/auth/callback.ts) and the settings page read it.
export const dynamic = "force-static";

export async function GET() {
  await drawnFrom(LISTS);
  return Response.json(await claimIndex());
}
