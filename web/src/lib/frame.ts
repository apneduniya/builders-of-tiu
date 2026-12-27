// What stands around every page and comes from a release: the star count, and the footer's wall and its maker. It hardly ever
// changes, so it has a tag of its own: pages that are kept from one release to the next are only drawn again when it does.
import type { Release } from "./release";

export const MAKER = "apneduniya";

export function frameOf({
  repo,
  snapshot,
}: Pick<Release, "repo" | "snapshot">) {
  const maker = snapshot.people.find((p) => p.id === MAKER);
  return {
    /** null when nobody has counted: the button then only says "Star" */
    stars: repo?.stars ?? null,
    people: snapshot.people.length,
    maker: maker?.avatar ? maker.name : null,
  };
}
