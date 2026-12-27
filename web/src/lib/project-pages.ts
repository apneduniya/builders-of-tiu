import type { Project } from "@pipeline/projects";
import type { Person, Repo } from "./types";

/**
 * Projects with a page of their own: /u/<person>/p/<project>/. A trial (27 Dec 2026): each has something running, says what it
 * is, and had its picture looked at by a person. Left out: portfolios, copies of a known site, pages that are only a login or
 * a loading screen, and pictures of something else. More join if search engines list these and people open them.
 */
const PICKED = new Set(
  [
    "apneduniya/builders-of-tiu",
    "MohakGupta2004/ChainWork",
    "AnuragRoy485/hazir",
    "AdityaSeth777/AquaEcho",
    "AdityaSeth777/Audio-SpectraCLI",
    "parthasdey2304/doctoMPT-v2",
    "emtypyie/Emtypyie.cli",
    "workforakng/sharebite-platform",
    "Arhanabdullah/Gradia",
    "Boredooms/Moodwave-CLI",
    "Boredooms/midnight",
    "Boredooms/Trustlens",
    "ronisarkar-official/remarkio",
    "MIRACULOUS65/Sentinel_Ts_Rust_Sdk",
    "MIRACULOUS65/Syntropyy",
    "aryanul/E-commerce",
    "Barnali722/UrbanEye",
    "Pranajit01/caresync",
    "abjoraj-biswas/snip",
    "Phinix-BI/Mind-Care",
    "Phinix-BI/SanketBani",
    "varunpadia2005/ByteForge",
    "ankitsingh794/waymate",
    "Sangramjeet18/RASOI",
    "tanishasamanta14/AgriVisionAI",
    "Kingnayab007/Classic-Cobra",
    "RonakBairagi/SONICFORGE_AI",
    "RonakBairagi/SignalDesk_AI",
    "Yashraj5285/LOREGUARDAI",
    "Krrish-Kumar-Singh1255/Couples-Fight-Judge",
    "shantanudas20000-ship-it/Healora",
    "tewariruma/furniture-ecommerce",
    "soumojit622/Chromatic--Invoice-App",
    "Suman-Ghosh-2005/DOCUSURE-pro",
    "Ujjayini-101/ViscaraiAssist",
  ].map((k) => k.toLowerCase()),
);

/** What its address ends in: a dot there would read as a file. */
export const projectSlug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

type Who = Pick<Person, "id" | "github" | "elsewhere">;

/** Where a project's own page is, or null when it has none: it was picked, and still has a picture and a description. */
export function projectPage(
  p: Who,
  repo: Pick<Repo, "name" | "description">,
  project: Pick<Project, "shot"> | null | undefined,
): `/u/${string}/p/${string}` | null {
  if (p.elsewhere || !p.github || !repo.description || !project?.shot)
    return null;
  return PICKED.has(`${p.github}/${repo.name}`.toLowerCase())
    ? `/u/${p.id}/p/${projectSlug(repo.name)}`
    : null;
}
