import Link from "next/link";
import { Avatar } from "@/components/site/avatar";
import { NameMarks } from "@/components/site/name-marks";
import { asset } from "@/lib/base";
import { displayName } from "@/lib/format";
import type { Tile } from "@/lib/project-tiles";

/**
 * A project among many: its picture, its name, what it does in one line, and who made it. What it is built with, its stars and
 * its buttons are on its own page, one press away: the whole tile leads there, and only the maker's name leads elsewhere.
 */
export function ProjectTile({
  t: { page, name, does, kind, shot, by },
  first,
  under: H = "h2",
}: {
  t: Tile;
  /** on the first screen: its picture doesn't wait */
  first?: boolean;
  /** the heading level that fits where it stands */
  under?: "h2" | "h3";
}) {
  return (
    <li className="px-tile-pj" data-kind={kind}>
      {/* biome-ignore lint/performance/noImgElement: images are pre-sized WebP */}
      <img
        className="shot"
        src={asset(`/projects/${shot}`)}
        alt=""
        width={800}
        height={500}
        loading={first ? "eager" : "lazy"}
        decoding="async"
      />
      <H>
        <Link href={page}>{name}</Link>
      </H>
      <p>{does}</p>
      <div className="who">
        <Link href={`/u/${by.id}`}>
          <Avatar id={by.id} name={by.name} has={by.avatar} size={20} />
          <span>{displayName(by.name)}</span>
        </Link>
        <NameMarks claimed={by.claimed} level={by.level} still />
      </div>
    </li>
  );
}
