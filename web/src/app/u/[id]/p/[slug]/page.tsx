import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LevelPill } from "@/components/pixel/level";
import { LinkArrow } from "@/components/pixel/link-arrow";
import { Avatar } from "@/components/site/avatar";
import { PageDrawn } from "@/components/site/drawn";
import { JsonLd } from "@/components/site/json-ld";
import { ProjectLinks } from "@/features/profile/project-card";
import { asset } from "@/lib/base";
import { profile } from "@/lib/data";
import { displayName, plural } from "@/lib/format";
import { projectPage, projectSlug } from "@/lib/project-pages";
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
  const main = p.gh ?? p.lc;
  const more = p.gh!.repos.flatMap((r) => {
    const page =
      r.name === repo.name ? null : projectPage(p, r, it.projects[r.name]);
    return page ? [{ name: r.name, page, what: r.description }] : [];
  });
  return (
    <>
      <PageDrawn {...it.drawn} />
      <JsonLd data={projectLd(p, repo, project)} />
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
              <h2>Made by</h2>
              <Link href={`/u/${p.id}`} className="px-pj-by">
                <Avatar id={p.id} name={p.name} has={p.avatar} size={48} />
                <span>
                  <b>{name}</b>
                  <small>
                    {p.year ? `${p.year} year, ` : ""}Techno India University
                  </small>
                </span>
              </Link>
              {main && main.level !== "newcomer" && (
                <p className="px-lvline">
                  <LevelPill level={main.level} />
                  {main.rank && (
                    <span>
                      #{main.rank} on {p.gh ? "GitHub" : "LeetCode"}
                    </span>
                  )}
                </p>
              )}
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
                <p>
                  {[
                    repo.commits > 0 &&
                      `${plural(repo.commits, "commit")} by ${name.split(" ")[0]}`,
                    repo.stars > 0 && `${plural(repo.stars, "star")} on GitHub`,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </p>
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
                      <Link href={m.page}>{m.name}</Link>
                      <span>{m.what}</span>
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
