import { claimIndex } from "@/lib/data";

// Static file at build: the claim API (functions/api/auth/callback.ts) and the settings page read it.
export const dynamic = "force-static";

export async function GET() {
  return Response.json(await claimIndex());
}
