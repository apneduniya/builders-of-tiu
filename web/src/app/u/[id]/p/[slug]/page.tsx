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

/** One project: what it looks like, what it is, where to try it and who made it. */
export default async function ProjectPage(props: Params) {
  const it = await find(props);
  if (!it) notFound();
  const { p, repo, project } = it;
  const name = displayName(p.name);
  const crew = it.crews[repo.name] ?? [];
  const commits = crew.reduce((sum, c) => sum + c.commits, 0);
  const more = p.gh!.repos.flatMap((r) => {
    const page =
      r.name === repo.name ? null : projectPage(p, r, it.projects[r.name]);
    return page
      ? [
          {
            name: r.name,
            page,
            what: projectIntro(p.github!, r.name)?.does,
            shot: it.projects[r.name]!.shot,
          },
        ]
      : [];
  });
  return (
    <>
      <PageDrawn {...it.drawn} />
      <JsonLd data={projectLd(p, repo, project, crew)} />
      <section className="px-wrap px-hero solo">
        <div className="px-intro px-pj-intro">
          <h1>{repo.name}</h1>
          <p className="px-lede">{repo.description}</p>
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
            {project.about && (
              <section className="px-sec" aria-labelledby="about-title">
                <div className="px-sechead">
                  <h2 id="about-title">What it is</h2>
                  <span className="px-meta">From the project’s README</span>
                </div>
                <p className="px-pj-about">{project.about}</p>
              </section>
            )}
          </div>
          <aside className="px-rail" aria-label={`About ${repo.name}`}>
            <section className="px-rcard">
              <h2>{crew.length > 1 ? "Contributors" : "Made by"}</h2>
              <ul className="px-crew">
                {crew.map((c) => (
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
            </section>
            {project.stack.length > 0 && (
              <section className="px-rcard">
                <h2>Built with</h2>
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
              </section>
            )}
            {commits > 0 && (
              <section className="px-rcard">
                <h2>On GitHub</h2>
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
              </section>
            )}
            <section className="px-rcard">
              <h2>
                {more.length
                  ? `More by ${name.split(" ")[0]}`
                  : "More projects"}
              </h2>
              {more.length > 0 && (
                <ul className="px-pj-more">
                  {more.map((m) => (
                    <li key={m.page}>
                      <Link href={m.page}>
                        {/* biome-ignore lint/performance/noImgElement: images are pre-sized WebP */}
                        <img
                          src={asset(`/projects/${m.shot}`)}
                          alt=""
                          width={800}
                          height={500}
                          loading="lazy"
                          decoding="async"
                        />
                        <b>{m.name}</b>
                        <span>{m.what}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              <p className="px-meta">
                <Link href="/projects">
                  Projects by TIU students
                  <LinkArrow />
                </Link>
              </p>
            </section>
          </aside>
        </div>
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
