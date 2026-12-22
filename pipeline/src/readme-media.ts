// What a README shows of the project: its demo video, first real picture, and the address it is live at.
const NOT_A_PICTURE = /shields\.io|badge|skillicons|devicon|simpleicons|simple-icons|streak|stats|visitor|komarev|contrib\.rocks|capsule-render|typing-svg|trophy|star-history|logo|icon|opencollective/i;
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
    if (!src || src.startsWith("data:") || /\.svg($|\?)/i.test(src) || NOT_A_PICTURE.test(src)) continue;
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
