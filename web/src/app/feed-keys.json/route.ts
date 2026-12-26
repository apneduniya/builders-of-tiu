import { feedItems } from "@/lib/feed";
import { drawnFrom, LISTS } from "@/lib/release";
import { feedKey } from "@/lib/seen";

// What the feed holds right now, asked by the header to count what this browser hasn't seen (lib/seen.ts).
export const dynamic = "force-static";
export async function GET() {
  await drawnFrom(LISTS);
  return Response.json((await feedItems()).map(feedKey));
}
