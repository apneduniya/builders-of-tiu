import Link from "next/link";
import { Avatar } from "@/components/site/avatar";
import { NameMarks } from "@/components/site/name-marks";
import { asset } from "@/lib/base";
import { displayName } from "@/lib/format";
import type { Listed } from "@/lib/projects";

/**
 * A project among many: its picture, its name, what it does in one line, and who made it. What it is built with, its stars and
 * its buttons are on its own page, one press away: the whole tile leads there, and only the maker's name leads elsewhere.
 */
export function ProjectTile({
  it: { p, repo, project, page, kind, does },
  first,
}: {
  it: Listed;
  /** on the first screen: its picture doesn't wait */
  first?: boolean;
}) {
  return (
    <li className="px-tile-pj" data-kind={kind}>
      {/* biome-ignore lint/performance/noImgElement: images are pre-sized WebP */}
      <img
        className="shot"
        src={asset(`/projects/${project.shot}`)}
        alt=""
        width={800}
        height={500}
        loading={first ? "eager" : "lazy"}
        decoding="async"
      />
      <h2>
        <Link href={page as `/u/${string}`}>{repo.name}</Link>
      </h2>
      <p>{does}</p>
      <div className="who">
        <Link href={`/u/${p.id}`}>
          <Avatar id={p.id} name={p.name} has={p.avatar} size={20} />
          <span>{displayName(p.name)}</span>
        </Link>
        <NameMarks
          claimed={p.claimed}
          level={(p.gh ?? p.lc)?.level ?? null}
          still
        />
      </div>
    </li>
  );
}
