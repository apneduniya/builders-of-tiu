import type { Metadata } from "next";
import Link from "next/link";
import { PageDrawn } from "@/components/site/drawn";
import { ProjectCard } from "@/features/profile/project-card";
import { drawnNow } from "@/lib/data";
import { displayName } from "@/lib/format";
import { projectsWithPages } from "@/lib/projects";
import "@/features/projects/projects.css";

export const metadata: Metadata = {
  title: "Projects by Techno India University students",
  description:
    "Live projects built by Techno India University students: what each one does, what it is built with, who made it, and links to try it or read the code.",
};

export default async function ProjectsPage() {
  const all = await projectsWithPages();
  return (
    <>
      <PageDrawn {...(await drawnNow())} />
      <section className="px-wrap px-hero solo">
        <div className="px-intro">
          <h1>Projects by TIU students</h1>
          <p className="px-lede">
            {all.length > 0 && `${all.length} projects you can open and try. `}
            Each one was built by someone on <Link href="/">the board</Link>,
            and its code is on GitHub.
          </p>
        </div>
      </section>
      <div className="px-wrap px-pj-all">
        <ul className="px-projs">
          {all.map(({ p, repo, project }) => (
            <ProjectCard
              key={`${p.id}/${repo.name}`}
              id={p.id}
              owner={p.github!}
              repo={repo}
              project={project}
              by={{
                name: displayName(p.name),
                avatar: p.avatar,
                claimed: p.claimed,
                level: (p.gh ?? p.lc)?.level ?? null,
              }}
            />
          ))}
        </ul>
      </div>
    </>
  );
}
