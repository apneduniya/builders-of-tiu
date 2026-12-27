import "server-only";
import { people } from "./data";
import { type Tile, tilesOf } from "./project-tiles";
import { release } from "./release";

/** The gallery (project-tiles.ts), with what owners have changed about themselves since the release. */
export async function projectsWithPages(): Promise<Tile[]> {
  const { snapshot, projects } = await release();
  return tilesOf({
    snapshot: { ...snapshot, people: await people() },
    projects,
  });
}
