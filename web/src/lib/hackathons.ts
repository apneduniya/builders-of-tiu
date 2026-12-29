import "server-only";
import type { Hackathon } from "@pipeline/hackathons";
import { over } from "./hackathon-text";
import { release } from "./release";

export type { Hackathon };

/** Hackathons that weren't over when the release was made, for what is drawn again with each one. Their pages are kept until
 *  they change and draw from shared-pages.ts. */
export async function hackathons(): Promise<{
  events: Hackathon[];
  checkedAt: string | null;
}> {
  const { hackathons: h, snapshot } = await release();
  const now = Date.parse(snapshot.generatedAt);
  if (!h) return { events: [], checkedAt: null };
  return {
    events: h.events.filter((e) => !over(e, now)),
    checkedAt: h.checkedAt,
  };
}
