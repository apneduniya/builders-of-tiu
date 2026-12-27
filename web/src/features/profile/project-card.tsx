import type { Project } from "@pipeline/projects";
import { stackOf } from "@pipeline/stack";
import Link from "next/link";
import { PixelMark } from "@/components/pixel/mark";
import { PixelSprite } from "@/components/pixel/sprite";
import { Avatar } from "@/components/site/avatar";
import { NameMarks } from "@/components/site/name-marks";
import { asset } from "@/lib/base";
import { nf } from "@/lib/format";
import { projectPage } from "@/lib/project-pages";
import { STACK } from "@/lib/stack-names";
import type { Level, Repo } from "@/lib/types";
import { OwnerOnly } from "./owner-only";
import { ProjectCover } from "./project-cover";

export const out = {
  target: "_blank",
  rel: "noopener noreferrer nofollow",
} as const;

export const liveLabel = (url: string) =>
  /^https:\/\/discord\.com\/.*oauth2/.test(url)
    ? "Add to Discord"
    : "Live site";

/** Projects with a picture first: they say the most. Otherwise the order they came in. */
export function byPicture(repos: Repo[], projects: Record<string, Project>) {
  const has = (r: Repo) => Number(Boolean(projects[r.name]?.shot));
  return [...repos].sort((a, b) => has(b) - has(a));
}

/** One project in the gallery: what it looks like, what it is, and where to open it. Only the buttons, a video's picture and the name of one with a page of its own are links. */
export function ProjectCard({
  id,
  owner,
  repo: r,
  project: p,
  by,
}: {
  /** whose profile this is on */
  id: string;
  owner: string;
  repo: Repo;
  /** its picture, stack and links (pipeline/src/projects.ts); one we haven't looked at shows its language and GitHub */
  project: Project | null;
  /** who made it, on pages that aren't theirs */
  by?: {
    name: string;
    avatar: boolean;
    claimed: boolean;
    level: Level | null;
  };
}) {
  const page = projectPage({ id, github: owner }, r, p);
  const stack = p?.stack.length ? p.stack : stackOf({}, [], r.lang);
  const picture = p?.shot && (
    // biome-ignore lint/performance/noImgElement: static export, images are pre-sized WebP
    <img
      src={asset(`/projects/${p.shot}`)}
      alt={
        p.shotOf === "site"
          ? `The live site of ${r.name}`
          : p.shotOf === "video"
            ? ""
            : `${r.name}, from its README`
      }
      width={800}
      height={500}
      loading="lazy"
      decoding="async"
    />
  );
  return (
    <li className="px-proj">
      {!picture ? (
        <ProjectCover name={r.name} stack={stack} />
      ) : p.shotOf === "video" && p.demo ? (
        <a
          className="shot"
          href={p.demo}
          {...out}
          aria-label={`Watch the demo of ${r.name}`}
        >
          {picture}
          <span className="play">
            <PixelSprite name="play" size={24} />
          </span>
        </a>
      ) : (
        <div className="shot">{picture}</div>
      )}
      <div className="about">
        <div className="head">
          <h3>{page ? <Link href={page}>{r.name}</Link> : r.name}</h3>
          {r.stars > 0 && (
            <span className="stars">
              <PixelSprite name="star" size={12} />
              {nf.format(r.stars)}
              <span className="px-sr">{r.stars === 1 ? "star" : "stars"}</span>
            </span>
          )}
        </div>
        {by && (
          <span className="by">
            by{" "}
            <Link href={`/u/${id}`}>
              <Avatar id={id} name={by.name} has={by.avatar} size={20} />
              {by.name}
            </Link>
            <NameMarks claimed={by.claimed} level={by.level} still />
          </span>
        )}
        {r.description && <p>{r.description}</p>}
        <ul className="stack" aria-label="Built with">
          {stack.length
            ? stack.map((k) => (
                <li key={k}>
                  {/* biome-ignore lint/performance/noImgElement: a small static SVG */}
                  <img
                    src={asset(`/stack/${k}.svg`)}
                    alt=""
                    width={16}
                    height={16}
                  />
                  {STACK[k] ?? k}
                </li>
              ))
            : r.lang && <li>{r.lang}</li>}
        </ul>
        {!r.counts && (
          <OwnerOnly id={id}>
            <p className="px-mine">{r.note}</p>
          </OwnerOnly>
        )}
      </div>
      <ProjectLinks owner={owner} name={r.name} project={p} />
    </li>
  );
}

/** Where to open it: its live site, its demo and its code. */
export function ProjectLinks({
  owner,
  name,
  project: p,
}: {
  owner: string;
  name: string;
  project: Pick<Project, "live" | "demo"> | null;
}) {
  return (
    <div className="open">
      {p?.live && (
        <a className="px-chip on" href={p.live} {...out}>
          {liveLabel(p.live)}
          {/* "Add to Discord" already says where it goes */}
          {liveLabel(p.live) === "Live site" && (
            <PixelSprite name="external" size={12} />
          )}
          <span className="px-sr">of {name}</span>
        </a>
      )}
      {p?.demo && (
        <a className="px-chip" href={p.demo} {...out}>
          <PixelSprite name="play" size={12} />
          Demo
          <span className="px-sr">of {name}</span>
        </a>
      )}
      <a
        className="px-chip"
        href={`https://github.com/${owner}/${name}`}
        {...out}
      >
        <PixelMark name="github" size={18} />
        {/* beside two other buttons the mark says it alone, so the three stay on one line */}
        <span className={p?.live && p.demo ? "px-sr" : undefined}>GitHub</span>
        <span className="px-sr">repository of {name}</span>
      </a>
    </div>
  );
}
