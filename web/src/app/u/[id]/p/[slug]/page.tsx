import { LANG } from "@pipeline/stack";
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
import { Notices } from "@/components/site/notice";
import { OwnerOnly } from "@/features/profile/owner-only";
import { ProjectLinks } from "@/features/profile/project-card";
import { ProjectCover } from "@/features/profile/project-cover";
import { BadgeToCopy } from "@/features/profile/readme-badge";
import { ShareButton } from "@/features/profile/share-button";
import { Cheer, CheerCard, CheerWhy } from "@/features/projects/cheer";
import { Comments } from "@/features/projects/comments";
import { EditProject } from "@/features/projects/edit-project";
import { ProjectShots } from "@/features/projects/project-shots";
import { ProjectTile } from "@/features/projects/project-tile";
import { projectBadgeSnippet } from "@/lib/badge";
import { asset } from "@/lib/base";
import { CLAIMS } from "@/lib/claims";
import { profile } from "@/lib/data";
import { displayName, nf, plural } from "@/lib/format";
import type { Crew } from "@/lib/profile";
import { SITE } from "@/lib/site";
import { STACK } from "@/lib/stack-names";
import { projectLd } from "@/lib/structured-data";
import { talkAbout } from "@/lib/talk";
import "@/features/projects/projects.css";

// drawn when someone first asks for it, then kept until its maker's data changes (ADR 0015)
export const generateStaticParams = () => [];

type Params = { params: Promise<{ id: string; slug: string }> };

/** One of the maker's own pages: it shows only what is in their profile (lib/profile.ts). */
async function find({ params }: Params) {
  const { id, slug } = await params;
  const it = await profile(id);
  const x = it && Object.hasOwn(it.pages, slug) ? it.pages[slug] : null;
  return it && x ? { p: it.p, drawn: it.drawn, x } : null;
}

/** With its full stop, which few descriptions on GitHub have. */
const sentence = (s: string) =>
  /[.!?…।]$/.test(s.trim()) ? s : `${s.trim()}.`;

export async function generateMetadata(props: Params): Promise<Metadata> {
  const it = await find(props);
  if (!it) return {};
  const { p, x } = it;
  const name = displayName(p.name);
  const built = x.project.stack.map((k) => STACK[k] ?? k).join(", ");
  return {
    title: `${x.title} by ${name}`,
    description: `${sentence(x.added ? x.does : (x.repo.description ?? x.does))} Made by ${name}, Techno India University${built ? `, with ${built}` : ""}.`,
    // nothing to try any more: the page stays for whoever has the link
    robots: x.project.live ? undefined : { index: false },
  };
}

/** How many of the people who wrote it are listed; GitHub has the rest. */
const CREW = 5;

/** One project: what it does, what it looks like, where to try it, who made it, and where to go next. */
export default async function ProjectPage(props: Params) {
  const it = await find(props);
  if (!it) notFound();
  const { p, x } = it;
  const { repo, project, crew, next } = x;
  const talk = await talkAbout(x.full);
  const [owner, name] = x.full.split("/") as [string, string];
  const rest = crew.length > CREW + 1 ? crew.length - CREW : 0;
  const { stack } = project;
  // a language we have no logo for isn't in the stack
  const lang = repo.lang && !LANG[repo.lang] ? repo.lang : null;
  const commits = crew.reduce((sum, c) => sum + c.commits, 0);
  return (
    <>
      <PageDrawn {...it.drawn} />
      <JsonLd data={projectLd(p, x)} />
      {CLAIMS && <Notices />}
      <section className="px-wrap px-hero solo">
        <div className="px-intro px-pj-intro">
          <h1>{x.title}</h1>
          <p className="px-lede">{x.does}</p>
          <ProjectLinks owner={owner} name={name} project={project}>
            <EditProject owner={p.id} repo={x.full} />
            {CLAIMS && <Cheer repo={x.full} name={x.title} talk={talk} />}
          </ProjectLinks>
          {CLAIMS && <CheerWhy repo={x.full} talk={talk} />}
        </div>
      </section>
      <div className="px-wrap">
        <div className="px-pj">
          <div className="px-pj-main min-w-0">
            {x.shots.length > 0 ? (
              <ProjectShots
                shots={x.shots.map(asset)}
                alt={
                  x.shots[0]!.startsWith("/uploads/")
                    ? `${x.title}, from its maker`
                    : project.shotOf === "site"
                      ? `The live site of ${x.title}`
                      : `${x.title}, from its ${project.shotOf === "video" ? "demo video" : "README"}`
                }
              />
            ) : (
              <ProjectCover name={x.title} stack={stack} />
            )}
            {/* where its maker lands after adding it; nobody else has a README to put it in */}
            <OwnerOnly id={p.id}>
              <section className="px-sec" aria-labelledby="badge-title">
                <h2 id="badge-title">Show it in its README</h2>
                <BadgeToCopy
                  page={x.page}
                  line={x.title}
                  snippet={projectBadgeSnippet(SITE, x.page, x.title)}
                >
                  <ShareButton title={x.title} text={`${x.title}: ${x.does}`} />
                </BadgeToCopy>
              </section>
            </OwnerOnly>
            <section className="px-sec" aria-labelledby="about-title">
              <h2 id="about-title">About</h2>
              {/* its maker's words or the README's opening, else what the repo says of itself */}
              <p className="px-pj-about">
                {project.about ?? repo.description ?? x.does}
              </p>
            </section>
            {CLAIMS && <Comments repo={x.full} maker={p.id} talk={talk} />}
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
                        ? // the maker, when their commits aren't linked to their account
                          c.commits > 0
                          ? plural(c.commits, "commit")
                          : "Maker"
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
                    href={`https://github.com/${x.full}/graphs/contributors`}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                  >
                    {rest} more on GitHub
                    <LinkArrow out />
                  </a>
                </p>
              )}
            </section>
            {CLAIMS && <CheerCard repo={x.full} talk={talk} />}
            {x.looking.length > 0 && (
              <section className="px-rcard">
                <h2>Looking for</h2>
                <ul className="px-pj-roles">
                  {x.looking.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
                <p className="px-meta">
                  <a
                    href={p.linkedin ?? `https://github.com/${p.github}`}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                  >
                    Write to {displayName(p.name).split(" ")[0]}
                    <LinkArrow out />
                  </a>
                </p>
              </section>
            )}
            {(stack.length > 0 || lang || commits > 0 || repo.stars > 0) && (
              <section className="px-rcard">
                <h2>Built with</h2>
                {(stack.length > 0 || lang) && (
                  <ul className="px-pj-stack">
                    {stack.map((k) => (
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
                    {lang && <li>{lang}</li>}
                  </ul>
                )}
                {(commits > 0 || repo.stars > 0) && (
                  <ul className="px-pj-nums">
                    {commits > 0 && (
                      <li>
                        <PixelSprite name="commit" size={18} />
                        <b>{nf.format(commits)}</b>
                        <span>{commits === 1 ? "commit" : "commits"}</span>
                      </li>
                    )}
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
            )}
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
