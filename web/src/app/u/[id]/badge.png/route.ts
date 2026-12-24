import { badgeImage } from "@/features/og/badge";
import { badgeLine } from "@/lib/badge";
import { people, person } from "@/lib/data";

export const dynamic = "force-static";
export const dynamicParams = false;
export function generateStaticParams() {
  return people().map((p) => ({ id: p.id }));
}

/** The README badge (lib/badge.ts), drawn again with every daily build. */
export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const p = person((await params).id);
  if (!p) return new Response("not found", { status: 404 });
  return badgeImage(badgeLine(p), (p.gh ?? p.lc)?.level ?? "newcomer");
}
