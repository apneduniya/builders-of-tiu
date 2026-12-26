import "server-only";
import type { Hackathon } from "@pipeline/hackathons";
import { release } from "./release";

export type { Hackathon };

/** Hackathons that weren't over when the release was made. */
export async function hackathons(): Promise<{
  events: Hackathon[];
  checkedAt: string | null;
}> {
  const { hackathons: h, snapshot } = await release();
  if (!h) return { events: [], checkedAt: null };
  const now = Date.parse(snapshot.generatedAt);
  return {
    events: h.events.filter((e) => Date.parse(e.ends) > now),
    checkedAt: h.checkedAt,
  };
}
