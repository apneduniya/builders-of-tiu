import { tagKey } from "@pipeline/submitted";
import Link from "next/link";
import { Avatar } from "@/components/site/avatar";
import { NameMarks } from "@/components/site/name-marks";
import { ProjectCover } from "@/features/profile/project-cover";
import { asset } from "@/lib/base";
import { displayName } from "@/lib/format";
import type { Tile } from "@/lib/project-tiles";
import { TileCheer } from "./cheer";

/**
 * A project among many: its picture, its name, what it does in one line, and who made it. What it is built with, its stars and
 * its buttons are on its own page, one press away: the whole tile leads there, and only the maker's name leads elsewhere.
 */
export function ProjectTile({
  t: { page, repo, name, does, kind, tag, shot, stack, by },
  cheers,
  first,
  under: H = "h2",
}: {
  t: Tile;
  /** how many, where it can be cheered: in the gallery */
  cheers?: number;
  /** on the first screen: its picture doesn't wait */
  first?: boolean;
  /** the heading level that fits where it stands */
  under?: "h2" | "h3";
}) {
  return (
    <li className="px-tile-pj" data-kind={tagKey({ kind, tag })}>
      {shot ? (
        // biome-ignore lint/performance/noImgElement: images are pre-sized
        <img
          className="shot"
          src={asset(shot)}
          alt=""
          width={800}
          height={500}
          loading={first ? "eager" : "lazy"}
          decoding="async"
        />
      ) : (
        <ProjectCover name={name} stack={stack} />
      )}
      <H>
        <Link href={page}>{name}</Link>
      </H>
      {cheers !== undefined && (
        <TileCheer repo={repo} name={name} count={cheers} by={by.id} />
      )}
      <p>{does}</p>
      <div className="who">
        <Link href={`/u/${by.id}`}>
          <Avatar id={by.id} name={by.name} has={by.avatar} size={20} />
          <span>{displayName(by.name)}</span>
        </Link>
        <NameMarks claimed={by.claimed} level={by.level} />
      </div>
    </li>
  );
}
