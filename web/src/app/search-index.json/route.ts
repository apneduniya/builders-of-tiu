import { searchIndex } from "@/lib/data";
import { drawnFrom, LISTS } from "@/lib/release";

// Static file at build (static export), fetched by the search palette only when it opens.
export const dynamic = "force-static";

export async function GET() {
  await drawnFrom(LISTS);
  return Response.json(await searchIndex());
}
