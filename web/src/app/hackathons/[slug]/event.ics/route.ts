import { calendar } from "@/lib/calendar";
import { snapshot } from "@/lib/data";
import { hackathons } from "@/lib/hackathons";

export const dynamic = "force-static";

export async function generateStaticParams() {
  return (await hackathons()).events.map(({ slug }) => ({ slug }));
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const { events } = await hackathons();
  const event = events.find((e) => e.slug === slug);
  if (!event) return new Response(null, { status: 404 });
  return new Response(calendar(event, (await snapshot()).generatedAt), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${event.slug}.ics"`,
    },
  });
}
