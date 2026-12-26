import { revalidateTag } from "next/cache";

// Marks pages as out of date. Only the Worker calls it (worker.ts keeps the address from everyone else), because
// revalidateTag works nowhere but inside Next.
export async function POST(req: Request) {
  const { tags } = (await req.json()) as { tags: string[] };
  // At once, never "within five minutes": a tag has one expiry time, each release would put it off again, and with one a
  // minute a page nobody had opened for hours was still handed out as it was.
  for (const t of tags) revalidateTag(t, { expire: 0 });
  return Response.json({ tags });
}
