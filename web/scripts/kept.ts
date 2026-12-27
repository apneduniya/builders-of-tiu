import { join } from "node:path";

/** What everyone's own page shows in the live release: written by release.ts, read by the next one and by ready.ts. */
export type Kept = {
  version: string;
  /** id -> the code of their page (src/lib/profile.ts) */
  pages: Record<string, string>;
  /** the code of what stands around every page (src/lib/frame.ts) */
  frame: string;
  /** the release that last put every page out of date */
  all: string;
};

export const keptFile = (data: string, bucket: string) =>
  join(data, "..", "cache", `pages-${bucket}.json`);
