import { feedItems } from "@/lib/feed";

// The whole feed, fetched when someone goes past the first updates on /activity or filters them. One file, not a file per
// page of it: releases come minutes apart, and pages from two of them would repeat or skip updates.
export const dynamic = "force-static";
export async function GET() {
  return Response.json(await feedItems());
}
