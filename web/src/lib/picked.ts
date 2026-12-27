// The projects we picked ourselves. No aliases in here: the claim API reads it too.
import type { Intro, ProjectKind } from "../../../pipeline/src/submitted";

/**
 * Projects with a page of their own: /u/<person>/p/<project>/. A trial (27 Dec 2026): each has something running, says what it
 * is, and had its picture looked at by a person. Left out: portfolios, copies of a known site, pages that are only a login or
 * a loading screen, and pictures of something else. Others go in by the same rules on their own (pipeline/src/pick.ts); these
 * lines were written by hand, so they win.
 *
 * Each has what it is for, and what it does in words anyone reads: written by hand from its README, a fact and never praise,
 * short enough (44 letters) to fit one line under its picture.
 */
const PICKED: Record<string, [kind: ProjectKind, does: string]> = {
  "apneduniya/builders-of-tiu": [
    "study",
    "Ranks TIU students on what they build",
  ],
  "MohakGupta2004/ChainWork": ["work", "Post freelance jobs, or bid on them"],
  "AnuragRoy485/hazir": ["daily", "Guest lists with a live headcount"],
  "workforakng/sharebite-platform": [
    "public",
    "Gets spare food to people who need it",
  ],
  "AdityaSeth777/AquaEcho": [
    "health",
    "Helps blind swimmers hold a straight line",
  ],
  "AdityaSeth777/Audio-SpectraCLI": [
    "music",
    "Shows live sound as a frequency graph",
  ],
  "parthasdey2304/doctoMPT-v2": [
    "health",
    "Talk to an AI doctor by voice and video",
  ],
  "emtypyie/Emtypyie.cli": ["code", "Installs EMTYPYIE’s apps from a terminal"],
  "Arhanabdullah/Gradia": ["study", "Manages and publishes exam results"],
  "Boredooms/Moodwave-CLI": [
    "music",
    "Plays music to match the code you write",
  ],
  "Boredooms/midnight": [
    "money",
    "Private voting with results anyone can check",
  ],
  "Boredooms/Trustlens": ["safety", "Checks if a link or message is a scam"],
  "ronisarkar-official/remarkio": [
    "tools",
    "Drafts LinkedIn comments in your tone",
  ],
  "MIRACULOUS65/Sentinel_Ts_Rust_Sdk": [
    "money",
    "Scores crypto wallets for fraud risk",
  ],
  "MIRACULOUS65/Syntropyy": [
    "money",
    "Swaps cash and digital money at local shops",
  ],
  "aryanul/E-commerce": ["shop", "A starter online shop with cart and login"],
  "Barnali722/UrbanEye": ["public", "Report problems in your city"],
  "Pranajit01/caresync": ["health", "Hospital queues and free beds, live"],
  "abjoraj-biswas/snip": ["tools", "Blocks ads and trackers"],
  "Phinix-BI/Mind-Care": ["health", "Mental health self-checks and support"],
  "Phinix-BI/SanketBani": ["health", "Turns text into Indian Sign Language"],
  "varunpadia2005/ByteForge": [
    "tools",
    "Converts and compresses files in the browser",
  ],
  "ankitsingh794/waymate": ["travel", "Plans trips together with friends"],
  "Sangramjeet18/RASOI": ["food", "Food and recipes to explore"],
  "tanishasamanta14/AgriVisionAI": [
    "nature",
    "Spots plant diseases from a photo",
  ],
  "Kingnayab007/Classic-Cobra": [
    "games",
    "The snake game, with portals and levels",
  ],
  "RonakBairagi/SONICFORGE_AI": [
    "music",
    "Makes music and sound effects with AI",
  ],
  "RonakBairagi/SignalDesk_AI": [
    "money",
    "Researches Indian stocks, with sources",
  ],
  "Yashraj5285/LOREGUARDAI": [
    "fun",
    "Helps write screenplays and find plot holes",
  ],
  "Krrish-Kumar-Singh1255/Couples-Fight-Judge": [
    "fun",
    "Decides who is wrong in a couple’s fight",
  ],
  "shantanudas20000-ship-it/Healora": [
    "health",
    "Find doctors and hospitals near you",
  ],
  "tewariruma/furniture-ecommerce": ["shop", "An online furniture shop"],
  "soumojit622/Chromatic--Invoice-App": [
    "money",
    "Sends invoices and payment reminders",
  ],
  "Suman-Ghosh-2005/DOCUSURE-pro": [
    "public",
    "Checks documents for government schemes",
  ],
  "Ujjayini-101/ViscaraiAssist": [
    "work",
    "Suggests careers and what to learn next",
  ],
};
const picked = new Map(
  Object.entries(PICKED).map(([k, v]) => [k.toLowerCase(), v]),
);

/** What a picked project is for and what it does. */
export function projectIntro(owner: string, repo: string): Intro | null {
  const it = picked.get(`${owner}/${repo}`.toLowerCase());
  return it ? { kind: it[0], does: it[1] } : null;
}

/** What its address ends in: a dot there would read as a file. */
export const projectSlug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
