import "server-only";
import { release } from "./release";

/** The site's stars at the last sync, or null when nobody has counted (the button then only says "Star"). */
export const repoStars = async (): Promise<number | null> =>
  (await release()).repo?.stars ?? null;
