import Link from "next/link";
import { LinkArrow } from "@/components/pixel/link-arrow";
import type { Tile } from "@/lib/project-tiles";
import { ProjectTile } from "./project-tile";
import "./projects.css";

/** A few of the gallery's own tiles across the page, and the way to the rest: under a project, and under the GitHub board. */
export function ProjectRow({ title, tiles }: { title: string; tiles: Tile[] }) {
  if (tiles.length === 0) return null;
  return (
    <section className="px-sec px-pj-next" aria-labelledby="next-title">
      <div className="px-sechead">
        <h2 id="next-title">{title}</h2>
        <span className="px-meta">
          <Link href="/projects">
            All projects
            <LinkArrow />
          </Link>
        </span>
      </div>
      <ul className="px-pj-all">
        {tiles.map((t) => (
          <ProjectTile key={t.page} t={t} under="h3" />
        ))}
      </ul>
    </section>
  );
}
