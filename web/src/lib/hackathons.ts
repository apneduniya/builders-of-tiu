import "server-only";
import type { Hackathon } from "@pipeline/hackathons";
import { over } from "./hackathon-text";
import { release } from "./release";

export type { Hackathon };

/** Hackathons that weren't over when the release was made, the ones that were, and when that was. */
export async function hackathons(): Promise<{
  events: Hackathon[];
  past: Hackathon[];
  checkedAt: string | null;
  now: number;
}> {
  const { hackathons: h, snapshot } = await release();
  const now = Date.parse(snapshot.generatedAt);
  if (!h) return { events: [], past: [], checkedAt: null, now };
  return {
    events: h.events.filter((e) => !over(e, now)),
    past: h.events.filter((e) => over(e, now)),
    checkedAt: h.checkedAt,
    now,
  };
}
