import { hackathons } from "@/lib/hackathons";
import { icsFor } from "@/lib/ics";

export const dynamic = "force-static";

export async function generateStaticParams() {
  const { events } = await hackathons();
  return events
    .filter((event) => event.starts)
    .map((event) => ({ slug: event.slug }));
}

/**
 * One hackathon as a calendar file, drawn again with each release like the activity RSS feed. "inline", because an iPhone
 * only saves an attachment, and offers to add the event otherwise. Computers still save it, under this name.
 */
export async function GET(
  _: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const { events, checkedAt } = await hackathons();
  const event = events.find((e) => e.slug === slug && e.starts);
  if (!event) return new Response("not found", { status: 404 });
  return new Response(icsFor(event, checkedAt), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `inline; filename="${event.slug}.ics"`,
    },
  });
}
