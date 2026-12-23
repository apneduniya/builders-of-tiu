// What search engines read beside the page (schema.org). Only facts the page itself shows.
import { SITE } from "./site";
import type { Person } from "./types";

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

export const profileLd = (p: Person, updated: string) => ({
  "@context": "https://schema.org",
  "@type": "ProfilePage",
  url: `${SITE}/u/${p.id}/`,
  dateModified: updated,
  mainEntity: {
    "@type": "Person",
    name: p.name,
    affiliation: TIU,
    ...(p.avatar ? { image: `${SITE}/avatars/${p.id}-256.webp` } : {}),
    sameAs: [
      p.github && `https://github.com/${p.github}`,
      p.leetcode && `https://leetcode.com/u/${p.leetcode}/`,
      p.linkedin,
      p.website,
    ].filter(Boolean),
  },
});
