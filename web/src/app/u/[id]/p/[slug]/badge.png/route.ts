import { projectBadgeImage } from "@/features/og/badge";
import { profile } from "@/lib/data";

export const dynamic = "force-static";
// drawn when someone first asks for it, then kept until its maker's data changes (ADR 0015)
export const generateStaticParams = () => [];

/** The badge for a project's own README (lib/badge.ts). */
export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string; slug: string }> },
) {
  const { id, slug } = await params;
  const pages = (await profile(id))?.pages;
  const x = pages && Object.hasOwn(pages, slug) ? pages[slug] : null;
  if (!x) return new Response("not found", { status: 404 });
  return projectBadgeImage(x.title);
}
