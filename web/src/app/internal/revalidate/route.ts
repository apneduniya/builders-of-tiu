import { revalidateTag } from "next/cache";

// Marks pages as out of date. Only the Worker calls it (worker.ts keeps the address from everyone else), because
// revalidateTag works nowhere but inside Next.
export async function POST(req: Request) {
  const { tags, grace } = (await req.json()) as {
    tags: string[];
    /** seconds the old page may still be shown while the new one is drawn; 0: never */
    grace: number;
  };
  for (const t of tags) revalidateTag(t, { expire: grace });
  return Response.json({ tags, grace });
}
