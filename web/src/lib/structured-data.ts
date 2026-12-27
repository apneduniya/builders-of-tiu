// What search engines read beside the page (schema.org). Only facts the page itself shows.
import type { Hackathon } from "@pipeline/hackathons";
import type { Project } from "@pipeline/projects";
import { inWords } from "./hackathon-text";
import type { Crew } from "./profile";
import { projectSlug } from "./project-pages";
import { SITE } from "./site";
import type { Person, Repo } from "./types";

const TIU = {
  "@type": "CollegeOrUniversity",
  name: "Techno India University",
  address: {
    "@type": "PostalAddress",
    addressLocality: "Kolkata",
    addressCountry: "IN",
  },
};

export const siteLd = () => ({
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "Builders of TIU",
  url: `${SITE}/`,
  about: TIU,
});

/** An article of ours that is redone with the daily numbers. */
export const articleLd = (
  headline: string,
  path: string,
  published: string,
  updated: string,
) => ({
  "@context": "https://schema.org",
  "@type": "Article",
  headline,
  url: SITE + path,
  image: `${SITE}${path}opengraph-image`,
  datePublished: published,
  dateModified: updated,
  about: TIU,
  author: {
    "@type": "Person",
    name: "Adarsh Gupta",
    url: `${SITE}/u/apneduniya/`,
  },
});

export const profileLd = (p: Person, updated: string) => ({
  "@context": "https://schema.org",
  "@type": "ProfilePage",
  url: `${SITE}/u/${p.id}/`,
  dateModified: updated,
  mainEntity: {
    "@type": "Person",
    name: p.name,
    ...(p.elsewhere ? {} : { affiliation: TIU }),
    ...(p.avatar ? { image: `${SITE}/avatars/${p.id}-256.webp` } : {}),
    sameAs: [
      p.github && `https://github.com/${p.github}`,
      p.leetcode && `https://leetcode.com/u/${p.leetcode}/`,
      p.linkedin,
      p.website,
    ].filter(Boolean),
  },
});

/** A hackathon, once its days and its building are known: search engines ask for both, and a guess would be shown as fact. */
export function hackathonLd(e: Hackathon, now: number) {
  if (!e.starts || !e.ends || !e.venue) return null;
  const when = (iso: string) => (e.allDay ? iso.slice(0, 10) : iso);
  return {
    "@context": "https://schema.org",
    "@type": "Event",
    name: e.name,
    description: inWords(e, now),
    url: `${SITE}/hackathons/${e.slug}/`,
    image: `${SITE}/hackathons/${e.slug}/opengraph-image`,
    startDate: when(e.starts),
    endDate: when(e.ends),
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    location: {
      "@type": "Place",
      name: e.venue,
      address: {
        "@type": "PostalAddress",
        streetAddress: e.address ?? e.venue,
        addressLocality: e.city,
        addressRegion: "West Bengal",
        addressCountry: "IN",
      },
    },
  };
}

/** A project's code, and who wrote it. */
export const projectLd = (
  p: Person,
  repo: Repo,
  project: Project,
  crew: Crew[],
) => ({
  "@context": "https://schema.org",
  "@type": "SoftwareSourceCode",
  name: repo.name,
  description: repo.description,
  url: `${SITE}/u/${p.id}/p/${projectSlug(repo.name)}/`,
  codeRepository: `https://github.com/${p.github}/${repo.name}`,
  ...(repo.lang ? { programmingLanguage: repo.lang } : {}),
  image: `${SITE}/projects/${project.shot}`,
  author: {
    "@type": "Person",
    name: p.name,
    url: `${SITE}/u/${p.id}/`,
    affiliation: TIU,
  },
  contributor: crew
    .filter((c) => c.id !== p.id)
    .map((c) => ({
      "@type": "Person",
      name: c.id ? c.name : c.login,
      url: c.id ? `${SITE}/u/${c.id}/` : `https://github.com/${c.login}`,
    })),
});
