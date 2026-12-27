import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PartMark } from "@/components/pixel/part-mark";
import { PixelSprite } from "@/components/pixel/sprite";
import { PageDrawn } from "@/components/site/drawn";
import { Notices } from "@/components/site/notice";
import {
  ProjectChips,
  ProjectFilter,
} from "@/features/projects/project-filter";
import { ProjectTile } from "@/features/projects/project-tile";
import { CLAIMS } from "@/lib/claims";
import { drawnNow } from "@/lib/data";
import { plural } from "@/lib/format";
import { tagsOf } from "@/lib/project-tiles";
import { projectsWithPages } from "@/lib/projects";
import { cheerCounts } from "@/lib/talk";
import "@/features/activity/activity.css";
import "@/features/projects/projects.css";

export const metadata: Metadata = {
  title: "Projects by Techno India University students",
  description:
    "Live projects built by Techno India University students: what each one does, what it is built with, who made it, and links to try it or read the code.",
};

export default async function ProjectsPage() {
  const all = await projectsWithPages();
  const counts = tagsOf(all);
  const cheers = await cheerCounts();
  return (
    <>
      <PageDrawn {...(await drawnNow())} />
      {CLAIMS && <Notices />}
      <section className="px-wrap px-pj-head">
        <div className="px-intro">
          <h1>Projects by TIU students</h1>
          <p className="px-lede px-pj-lede">
            <b className="px-anim-host">
              <PartMark part="projects" size={18} />
              {all.length > 0 ? plural(all.length, "project") : "Projects"}
            </b>{" "}
            you can open and try, all built by people on{" "}
            <Link href="/">the board</Link>.
          </p>
        </div>
        {CLAIMS && (
          <Link href="/projects/new" className="px-btn dark">
            <PixelSprite name="plus" size={18} />
            Add your project
          </Link>
        )}
      </section>
      <div className="px-wrap">
        {all.length > 0 && (
          // reading the address waits for the browser; until then the same switches stand there
          <Suspense fallback={<ProjectChips counts={counts} pick={null} />}>
            <ProjectFilter counts={counts} />
          </Suspense>
        )}
        <ul className="px-pj-all" id="project-list">
          {all.map((t, i) => (
            <ProjectTile
              key={t.page}
              t={t}
              cheers={
                CLAIMS ? (cheers.get(t.repo.toLowerCase()) ?? 0) : undefined
              }
              first={i < 6}
            />
          ))}
        </ul>
      </div>
    </>
  );
}
