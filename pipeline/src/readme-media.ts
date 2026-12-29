import { piiIn } from "./pii";

// What a README shows of the project: its demo video, first real picture, the address it is live at, and what it says it is.
/** Services that draw badges and cards. */
const SERVICE = /shields\.io|skillicons|simpleicons|komarev|contrib\.rocks|capsule-render|typing-svg|readme-stats|streak-stats|profile-trophy|star-history|opencollective/i;
/** A file that is a badge, a logo or an icon by its own name or its folder's: not "silicon", nor "logout". */
const SMALL = /badge|logo(?!ut)|(?:^|[^a-z])(?:fav|app|dev)?icons?(?:[^a-z]|$)/i;
/** Where the file is inside its repository: what the repository is called says nothing about the picture. */
const inRepo = (src: string) => src.replace(/^https:\/\/(?:raw\.githubusercontent\.com\/[^/]+\/[^/]+|github\.com\/[^/]+\/[^/]+\/(?:blob|raw))\//i, "").replace(/([a-z\d])([A-Z])/g, "$1-$2");
const notAPicture = (src: string) => SERVICE.test(src) || SMALL.test(inRepo(src));
const IMG = String.raw`(?:!\[[^\]]*\]\(\s*<?([^)\s>]+)[^)]*\)|<img\b[^>]*?\bsrc\s*=\s*["']([^"']+)["'][^>]*>)`;
const YT = /(?:youtube\.com\/(?:watch\?(?:[^\s"')]*&)?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/;

/** A picture that links to a video is how a README embeds its demo; a bare link may be any tutorial, so it is skipped. */
export function demoVideo(md: string): { url: string; thumb: string } | null {
  const linked = new RegExp(String.raw`\[\s*${IMG}\s*\]\(\s*<?([^)\s>]+)|<a\b[^>]*?\bhref\s*=\s*["']([^"']+)["'][^>]*>\s*${IMG}`, "gi");
  for (const m of md.matchAll(linked)) {
    const url = m[3] ?? m[4] ?? "";
    const thumb = m[1] ?? m[2] ?? m[5] ?? m[6] ?? "";
    const id = url.match(YT)?.[1];
    if (id) return { url: `https://www.youtube.com/watch?v=${id}`, thumb: `https://i.ytimg.com/vi/${id}/hqdefault.jpg` };
    const loom = url.match(/^https:\/\/www\.loom\.com\/share\/([0-9a-f]{32})/)?.[1];
    if (loom && /^https:\/\/cdn\.loom\.com\//.test(thumb)) return { url: `https://www.loom.com/share/${loom}`, thumb: thumb.replace(/-(?:full|with)-play(?=\.)/, "") }; // the one without a play button drawn in
  }
  return null;
}

/** Pictures in the README, absolute, badges and logos left out. */
export function readmeImages(md: string, repo: string): string[] {
  const out: string[] = [];
  for (const m of md.matchAll(new RegExp(IMG, "gi"))) {
    const src = m[1] ?? m[2] ?? "";
    if (!src || src.startsWith("data:") || /\.svg($|\?)/i.test(src) || notAPicture(src)) continue;
    const blob = src.match(/^https:\/\/github\.com\/([^/]+\/[^/]+)\/(?:blob|raw)\/([^?]+)/);
    if (blob) out.push(`https://raw.githubusercontent.com/${blob[1]}/${blob[2]}`);
    else if (/^https:\/\/(raw\.githubusercontent\.com|user-images\.githubusercontent\.com|github\.com\/(user-attachments|[^/]+\/[^/]+\/assets)|i\.imgur\.com)\//.test(src)) out.push(src);
    else if (!/^[a-z]+:|^\/\//i.test(src)) out.push(`https://raw.githubusercontent.com/${repo}/HEAD/${src.replace(/^\.?\//, "")}`);
  }
  return [...new Set(out)];
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
/** A deployed address in the README, only when it carries the repo's own name: other links there are often someone else's. */
export function readmeLive(md: string, name: string): string | null {
  const key = slug(name);
  if (key.length < 4) return null;
  for (const m of md.matchAll(/https:\/\/[a-z0-9.-]+\.(?:vercel\.app|netlify\.app|github\.io|onrender\.com|streamlit\.app|pages\.dev|web\.app|hf\.space|up\.railway\.app|fly\.dev)(?:\/[^\s)"'<>\]`*]*)?/gi)) {
    const u = m[0].replace(/[.,;]+$/, "");
    if (slug(u.replace(/^https:\/\//, "").split("?")[0]!).includes(key)) return u;
  }
  return null;
}

/** Parts of a README that are about getting it or changing it, not about what it is. */
const NOT_ABOUT = /install|usage|getting started|quick ?start|set ?up|run|release|what.?s new|change ?log|version|licen[cs]e|contribut|tech|stack|prerequisite|deploy|credit|author|team/i;
/** Asks, credits and lead-ins to a list. */
const NOT_PROSE = /:$|^(?:built|made) (?:with|by|for)\b|\bstar (?:this|the) repo|^this release\b/i;

/**
 * What the project is, in its README's own words: the first one or two paragraphs of plain prose. Headings, lists, tables, code,
 * badges and quotes are passed over, and nothing is written when what is left is too short or holds a contact detail.
 */
export function readmeAbout(md: string): string | null {
  const text = md
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/^(```|~~~)[\s\S]*?^\1.*$/gm, "\n\n")
    .replace(/\r/g, "");
  const out: string[] = [];
  let size = 0;
  let headings = 0;
  for (const block of text.split(/\n\s*\n|\n(?=#)|(?<=^#[^\n]*)\n/m)) {
    // a list right under a sentence isn't part of it
    const b = block.trim().replace(/\n\s*(?:[-*+]|\d+[.)]) [\s\S]*$/, "");
    // further down, or past the first practical part, a paragraph is about a detail
    if (/^#/.test(b) && (++headings > 3 || (headings > 1 && NOT_ABOUT.test(b)))) break;
    if (!b || /^(#|[-*+] |\d+[.)] |\||>|<(?!(?:p|div|b|strong|em|i|a)\b)|={3}|-{3}|\*{3}|[ \t]{4})/.test(b)) {
      if (out.length) break; // the opening is over
      continue;
    }
    const s = b
      .replace(new RegExp(String.raw`\[\s*${IMG}\s*\]\([^)]*\)`, "gi"), "")
      .replace(new RegExp(IMG, "gi"), "")
      .replace(/`<([^>`]+)>`/g, "$1")
      .replace(/<[^>]*>/g, "")
      .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/https?:\/\/\S+/g, "")
      .replace(/(\*\*|__|`|~~)/g, "")
      .replace(/(^|[\s(])[*_](?=\S)|(?<=\S)[*_](?=[\s.,;:!?)]|$)/g, "$1")
      .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&")
      .replace(/\s+/g, " ")
      .trim();
    // prose: a sentence with an end, not a row of links or a slogan
    if (s.length < 60 || !/[.!?]($|\s)/.test(s) || (s.match(/[|•·]/g)?.length ?? 0) > 1 || NOT_PROSE.test(s.replace(/^[^\p{L}\d]+/u, ""))) {
      if (out.length) break;
      continue;
    }
    if (size + s.length > 700) break;
    out.push(s);
    size += s.length;
    if (out.length === 2) break;
  }
  const about = out.join("\n\n");
  return about.length >= 80 && !piiIn(about) ? about : null;
}
