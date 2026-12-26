import { hackathons } from "@/lib/hackathons";
import { icsFor } from "@/lib/ics";

export const dynamic = "force-static";

export async function generateStaticParams() {
  const { events } = await hackathons();
  return events.map((event) => ({ slug: event.slug }));
}

/** A calendar invite for one hackathon, written at build time like the activity RSS feed. */
export async function GET(
  _: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const { events, checkedAt } = await hackathons();
  const event = events.find((e) => e.slug === slug);
  if (!event) return new Response("not found", { status: 404 });
  return new Response(icsFor(event, checkedAt), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${event.slug}.ics"`,
    },
  });
}
