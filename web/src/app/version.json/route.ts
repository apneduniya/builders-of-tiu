import { CODE } from "@/lib/code";
import { version } from "@/lib/version";

// Which release and which code are live, asked by pages that have been open a while (components/site/freshness.tsx).
export const dynamic = "force-static";
export async function GET() {
  return Response.json({ version: await version(), code: CODE });
}
