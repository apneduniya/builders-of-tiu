import { searchIndex } from "@/lib/data";

// Static file at build (static export), fetched by the search palette only when it opens.
export const dynamic = "force-static";

export async function GET() {
  return Response.json(await searchIndex());
}
