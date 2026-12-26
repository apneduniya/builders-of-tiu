import { badgeImage } from "@/features/og/badge";
import { badgeLine } from "@/lib/badge";
import { person } from "@/lib/data";

export const dynamic = "force-static";
// drawn when someone first asks for it, then kept until its data changes (ADR 0015)
export const generateStaticParams = () => [];

/** The README badge (lib/badge.ts), drawn again when what it shows changes. */
export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const p = await person((await params).id);
  if (!p) return new Response("not found", { status: 404 });
  return badgeImage(badgeLine(p), (p.gh ?? p.lc)?.level ?? "newcomer");
}
