import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LinkArrow } from "@/components/pixel/link-arrow";
import { PartIcon } from "@/components/pixel/part-icon";
import { PixelSprite } from "@/components/pixel/sprite";
import { Avatar } from "@/components/site/avatar";
import { PageDrawn } from "@/components/site/drawn";
import { JsonLd } from "@/components/site/json-ld";
import { NameMarks } from "@/components/site/name-marks";
import { ProjectLinks } from "@/features/profile/project-card";
import { ProjectTile } from "@/features/projects/project-tile";
import { asset } from "@/lib/base";
import { profile } from "@/lib/data";
import { displayName, nf, plural } from "@/lib/format";
import type { Crew } from "@/lib/profile";
import { projectIntro, projectPage, projectSlug } from "@/lib/project-pages";
import { STACK } from "@/lib/stack-names";
import { projectLd } from "@/lib/structured-data";
import "@/features/projects/projects.css";

// drawn when someone first asks for it, then kept until its maker's data changes (ADR 0015)
export const generateStaticParams = () => [];

type Params = { params: Promise<{ id: string; slug: string }> };

/** One of the maker's own pages: it shows only what is in their profile (lib/profile.ts). */
async function find({ params }: Params) {
  const { id, slug } = await params;
  const it = await profile(id);
  const repo = it?.p.gh?.repos.find((r) => projectSlug(r.name) === slug);
  const project = repo && it?.projects[repo.name];
  if (!it || !repo || !project || !projectPage(it.p, repo, project))
    return null;
  return { ...it, repo, project };
}

export async function generateMetadata(props: Params): Promise<Metadata> {
  const it = await find(props);
  if (!it) return {};
  const { p, repo, project } = it;
  const name = displayName(p.name);
  const built = project.stack.map((k) => STACK[k] ?? k).join(", ");
  return {
    title: `${repo.name} by ${name}`,
    description: `${repo.description} Made by ${name}, Techno India University${built ? `, with ${built}` : ""}.`,
    // nothing to try any more: the page stays for whoever has the link
    robots: project.live ? undefined : { index: false },
  };
}

/** How many of the people who wrote it are listed; GitHub has the rest. */
const CREW = 5;

/** One project: what it does, what it looks like, where to try it, who made it, and where to go next. */
export default async function ProjectPage(props: Params) {
  const it = await find(props);
  if (!it) notFound();
  const { p, repo, project } = it;
  const crew = it.crews[repo.name] ?? [];
  const rest = crew.length > CREW + 1 ? crew.length - CREW : 0;
  const commits = crew.reduce((sum, c) => sum + c.commits, 0);
  const next = it.next[repo.name] ?? [];
  return (
    <>
      <PageDrawn {...it.drawn} />
      <JsonLd data={projectLd(p, repo, project, crew)} />
      <section className="px-wrap px-hero solo">
        <div className="px-intro px-pj-intro">
          <Link href="/projects" className="px-pj-back">
            <PixelSprite name="arrowLeft" size={12} />
            Projects
          </Link>
          <h1>{repo.name}</h1>
          <p className="px-lede">
            {projectIntro(p.github!, repo.name)?.does ?? repo.description}
          </p>
          <ProjectLinks owner={p.github!} name={repo.name} project={project} />
        </div>
      </section>
      <div className="px-wrap">
        <div className="px-pj">
          <div className="px-pj-main min-w-0">
            {/* biome-ignore lint/performance/noImgElement: images are pre-sized WebP */}
            <img
              className="px-pj-shot"
              src={asset(`/projects/${project.shot}`)}
              alt={
                project.shotOf === "site"
                  ? `The live site of ${repo.name}`
                  : `${repo.name}, from its ${project.shotOf === "video" ? "demo video" : "README"}`
              }
              width={800}
              height={500}
              fetchPriority="high"
            />
            <section className="px-sec" aria-labelledby="about-title">
              <h2 id="about-title">About</h2>
              {/* the README's own opening, else what the repo says of itself */}
              <p className="px-pj-about">{project.about ?? repo.description}</p>
            </section>
          </div>
          <aside className="px-rail" aria-label={`About ${repo.name}`}>
            <section className="px-rcard">
              <h2>{crew.length > 1 ? "Contributors" : "Made by"}</h2>
              <ul className="px-crew">
                {(rest ? crew.slice(0, CREW) : crew).map((c) => (
                  <CrewRow
                    key={c.login}
                    c={c}
                    sub={
                      crew.length > 1
                        ? plural(c.commits, "commit")
                        : [p.year && `${p.year} year`, "TIU"]
                            .filter(Boolean)
                            .join(", ")
                    }
                  />
                ))}
              </ul>
              {rest > 0 && (
                <p className="px-meta px-crew-rest">
                  <a
                    href={`https://github.com/${p.github}/${repo.name}/graphs/contributors`}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                  >
                    {rest} more on GitHub
                    <LinkArrow out />
                  </a>
                </p>
              )}
            </section>
            <section className="px-rcard">
              <h2>Built with</h2>
              {project.stack.length > 0 && (
                <ul className="px-pj-stack">
                  {project.stack.map((k) => (
                    <li key={k}>
                      {/* biome-ignore lint/performance/noImgElement: a small static SVG */}
                      <img
                        src={asset(`/stack/${k}.svg`)}
                        alt=""
                        width={20}
                        height={20}
                      />
                      {STACK[k] ?? k}
                    </li>
                  ))}
                </ul>
              )}
              {commits > 0 && (
                <ul className="px-pj-nums">
                  <li>
                    <PixelSprite name="commit" size={18} />
                    <b>{nf.format(commits)}</b>
                    <span>{commits === 1 ? "commit" : "commits"}</span>
                  </li>
                  {repo.stars > 0 && (
                    <li>
                      <PartIcon part="impact" size={18} />
                      <b>{nf.format(repo.stars)}</b>
                      <span>{repo.stars === 1 ? "star" : "stars"}</span>
                    </li>
                  )}
                </ul>
              )}
            </section>
          </aside>
        </div>
        {next.length > 0 && (
          <section className="px-sec px-pj-next" aria-labelledby="next-title">
            <div className="px-sechead">
              <h2 id="next-title">More projects</h2>
              <span className="px-meta">
                <Link href="/projects">
                  All projects
                  <LinkArrow />
                </Link>
              </span>
            </div>
            <ul className="px-pj-all">
              {next.map((t) => (
                <ProjectTile key={t.page} t={t} under="h3" />
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}

/** One person on the project: on the site their profile, else their GitHub account, which is all we know. */
function CrewRow({ c, sub }: { c: Crew; sub: string }) {
  if (!c.id)
    return (
      <li>
        <a
          href={`https://github.com/${c.login}`}
          target="_blank"
          rel="noopener noreferrer nofollow"
        >
          <Avatar id={c.login} name={c.login} has={false} size={40} />
          <span className="who">
            <b>{c.login}</b>
            <small>
              {sub}
              <PixelSprite name="external" size={12} label="on GitHub" />
            </small>
          </span>
        </a>
      </li>
    );
  return (
    <li>
      <Link href={`/u/${c.id}`}>
        <Avatar id={c.id} name={c.name} has={c.avatar} size={40} />
        <span className="who">
          <b>
            {displayName(c.name)}
            <NameMarks claimed={c.claimed} level={c.level} />
          </b>
          <small>
            {sub}
            {c.rank && (
              <span className="rk">
                <PixelSprite name="github" size={12} label="GitHub rank" />#
                {c.rank}
              </span>
            )}
          </small>
        </span>
      </Link>
    </li>
  );
}
