import { release } from "@/lib/release";

// What everyone's own page shows in the live release, as a short code each. A profile that is open asks for it when a
// release comes, and is only drawn again if its own code has changed (components/site/freshness.tsx).
export const dynamic = "force-static";
export async function GET() {
  const { version, pages = {} } = await release();
  return Response.json({ version, pages });
}
