import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageDrawn } from "@/components/site/drawn";
import {
  ProjectChips,
  ProjectFilter,
} from "@/features/projects/project-filter";
import { ProjectTile } from "@/features/projects/project-tile";
import { drawnNow } from "@/lib/data";
import { PROJECT_KINDS, type ProjectKind } from "@/lib/project-pages";
import { projectsWithPages } from "@/lib/projects";
import "@/features/activity/activity.css";
import "@/features/projects/projects.css";

export const metadata: Metadata = {
  title: "Projects by Techno India University students",
  description:
    "Live projects built by Techno India University students: what each one does, what it is built with, who made it, and links to try it or read the code.",
};

export default async function ProjectsPage() {
  const all = await projectsWithPages();
  const counts = Object.fromEntries(
    Object.keys(PROJECT_KINDS).map((k) => [
      k,
      all.filter((it) => it.kind === k).length,
    ]),
  ) as Record<ProjectKind, number>;
  return (
    <>
      <PageDrawn {...(await drawnNow())} />
      <section className="px-wrap px-hero solo">
        <div className="px-intro">
          <h1>Projects by TIU students</h1>
          <p className="px-lede">
            {all.length > 0 ? `${all.length} projects` : "Projects"} you can
            open and try, all built by people on <Link href="/">the board</Link>
            .
          </p>
        </div>
      </section>
      <div className="px-wrap">
        {all.length > 0 && (
          // reading the address waits for the browser; until then the same switches stand there
          <Suspense fallback={<ProjectChips counts={counts} pick={null} />}>
            <ProjectFilter counts={counts} />
          </Suspense>
        )}
        <ul className="px-pj-all" id="project-list">
          {all.map((it, i) => (
            <ProjectTile key={it.page} it={it} first={i < 6} />
          ))}
        </ul>
      </div>
    </>
  );
}
