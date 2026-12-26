import { version } from "@/lib/version";

// Which build is live, asked by pages that have been open a while (components/site/freshness.tsx).
export const dynamic = "force-static";
export async function GET() {
  return Response.json({ version: await version() });
}
