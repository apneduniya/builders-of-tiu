import "server-only";
import { current } from "./data";
import { type Tile, tilesOf } from "./project-tiles";
import { drawnFrom, RELEASE } from "./release";

/** The gallery (project-tiles.ts), with what owners have changed about themselves since the release. */
export async function projectsWithPages(): Promise<Tile[]> {
  await drawnFrom(RELEASE);
  const { snapshot, projects, added } = await current();
  return tilesOf({
    snapshot,
    projects,
    added,
  });
}
