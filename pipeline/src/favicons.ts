// Favicons for the live links in the activity feed (docs/specs/recent-activity.md): mirrored into the site's
// public folder like avatars (ADR 0005), so visitors' browsers never contact the linked sites. The URLs come from
// students' repo homepages, so every request is checked: https only, public addresses only (re-checked on every
// redirect), small bodies, short timeouts. Refreshed weekly; hosts no longer in the feed are removed.
import { lookup } from "node:dns/promises";
import { mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import { isIP } from "node:net";
import { join } from "node:path";
import sharp from "sharp";

const UA = "Mozilla/5.0 (compatible; BuildersOfTIU; +https://buildersof.tech)";
const WEEK = 7 * 86_400_000;
const MAX_HTML = 400_000;
const MAX_ICON = 300_000;

/** File name for a host: letters, digits and dashes only. */
export const faviconFile = (host: string) => `${host.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}.png`;

/** Loopback, private, link-local, CGNAT (Tailscale), multicast and reserved ranges, v4 and v6. */
export function privateAddress(ip: string): boolean {
  if (isIP(ip) === 4) {
    const [a, b] = ip.split(".").map(Number) as [number, number];
    return (
      a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 192 && b === 0) ||
      (a === 198 && (b === 18 || b === 19))
    );
  }
  const v = ip.toLowerCase();
  if (v.startsWith("::ffff:")) return privateAddress(v.slice(7));
  return v === "::" || v === "::1" || /^f[cd]/.test(v) || /^fe[89ab]/.test(v) || v.startsWith("ff");
}

export async function publicHost(url: URL): Promise<boolean> {
  if (url.protocol !== "https:" || url.port || url.username || url.password) return false;
  if (isIP(url.hostname)) return !privateAddress(url.hostname);
  if (!url.hostname.includes(".") || /\.(local|internal|lan|home|ts\.net)$/i.test(url.hostname)) return false;
  try {
    const addrs = await lookup(url.hostname, { all: true });
    return addrs.length > 0 && addrs.every((a) => !privateAddress(a.address));
  } catch {
    return false;
  }
}

/** GET with redirects followed by hand (each hop checked), a size cap and a timeout. */
export async function safeGet(start: string, max: number): Promise<{ url: URL; type: string; body: Buffer } | null> {
  let url = new URL(start);
  for (let hop = 0; hop < 4; hop++) {
    if (!(await publicHost(url))) return null;
    const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "*/*" }, redirect: "manual", signal: AbortSignal.timeout(10_000) }).catch(() => null);
    if (!res) return null;
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      url = new URL(res.headers.get("location")!, url);
      continue;
    }
    if (!res.ok || !res.body) return null;
    const chunks: Uint8Array[] = [];
    let size = 0;
    for await (const c of res.body as unknown as AsyncIterable<Uint8Array>) {
      size += c.length;
      if (size > max) return null;
      chunks.push(c);
    }
    return { url, type: res.headers.get("content-type") ?? "", body: Buffer.concat(chunks) };
  }
  return null;
}

/** Icon candidates from a page's <link rel=icon …> tags, biggest declared size first, then /favicon.ico. */
export function iconLinks(html: string, base: URL): string[] {
  const out: { href: string; size: number }[] = [];
  for (const tag of html.match(/<link\b[^>]*>/gi) ?? []) {
    const rel = tag.match(/\brel\s*=\s*["']?([^"'>]+)/i)?.[1]?.toLowerCase() ?? "";
    if (!/(^|\s)(icon|shortcut icon|apple-touch-icon)(\s|$)/.test(rel) && rel !== "shortcut icon") continue;
    const href = tag.match(/\bhref\s*=\s*["']([^"']+)["']/i)?.[1];
    if (!href || href.startsWith("data:")) continue;
    const size = Number(tag.match(/\bsizes\s*=\s*["']?(\d+)/i)?.[1] ?? (rel.includes("apple") ? 180 : /\.svg/i.test(href) ? 512 : 32));
    try {
      out.push({ href: new URL(href, base).toString(), size });
    } catch {}
  }
  out.sort((a, b) => b.size - a.size);
  return [...new Set([...out.map((o) => o.href), new URL("/favicon.ico", base).toString()])];
}

/** The largest PNG image inside an .ico file (modern icons embed PNGs); BMP-only icons give null. */
export function pngFromIco(buf: Buffer): Buffer | null {
  if (buf.length < 6 || buf.readUInt16LE(0) !== 0 || buf.readUInt16LE(2) !== 1) return null;
  const n = buf.readUInt16LE(4);
  let best: Buffer | null = null;
  let bestSize = 0;
  for (let i = 0; i < n; i++) {
    const e = 6 + i * 16;
    if (e + 16 > buf.length) break;
    const w = buf[e] || 256;
    const len = buf.readUInt32LE(e + 8);
    const off = buf.readUInt32LE(e + 12);
    const img = buf.subarray(off, off + len);
    if (img.length === len && img.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])) && w > bestSize) {
      best = img;
      bestSize = w;
    }
  }
  return best;
}

async function toPng(body: Buffer, file: string): Promise<boolean> {
  const src = pngFromIco(body) ?? body;
  try {
    const img = sharp(src, { density: 300, limitInputPixels: 4096 * 4096 });
    const meta = await img.metadata();
    if (!meta.width || meta.width < 16) return false;
    await img.resize(32, 32, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png({ compressionLevel: 9 }).toFile(file);
    return true;
  } catch {
    return false;
  }
}

/** Is the site up, and if so, its icon saved to `file`. A site that doesn't answer with a page is "down". */
async function fetchIcon(site: string, file: string): Promise<"icon" | "no-icon" | "down"> {
  const page = await safeGet(site, MAX_HTML);
  if (!page) return "down";
  const candidates = /html/i.test(page.type) ? iconLinks(page.body.toString("utf8"), page.url) : [new URL("/favicon.ico", page.url).toString()];
  for (const c of candidates.slice(0, 4)) {
    const icon = await safeGet(c, MAX_ICON);
    if (icon && (await toPng(icon.body, file))) return "icon";
  }
  return "no-icon";
}

export type SiteCheck = { up: boolean; icon: string | null };

/**
 * Checks every live link in `sites` (is it up?) and mirrors its icon, each at most weekly. Returns host -> result.
 * `markers` remembers "up, no icon" and "down" for a week so the same sites aren't retried daily.
 */
export async function syncFavicons(dir: string, markers: string, sites: string[], now = Date.now()): Promise<Map<string, SiteCheck>> {
  mkdirSync(dir, { recursive: true });
  mkdirSync(markers, { recursive: true });
  const fresh = (f: string) => {
    try {
      return now - statSync(f).mtimeMs < WEEK;
    } catch {
      return false;
    }
  };
  const out = new Map<string, SiteCheck>();
  const keep = new Set<string>();
  const byHost = new Map<string, string>();
  for (const s of sites) {
    try {
      byHost.set(new URL(s).host.toLowerCase(), s);
    } catch {}
  }
  for (const [host, site] of byHost) {
    const name = faviconFile(host);
    const file = join(dir, name);
    const none = join(markers, `${name}.none`);
    keep.add(name);
    if (fresh(file)) {
      out.set(host, { up: true, icon: name });
      continue;
    }
    if (fresh(none)) {
      out.set(host, { up: (await Bun.file(none).text()) !== "down", icon: null });
      continue;
    }
    const got = await fetchIcon(site, file).catch(() => "down" as const);
    if (got === "icon") out.set(host, { up: true, icon: name });
    else {
      out.set(host, { up: got === "no-icon", icon: null });
      await Bun.write(none, got);
    }
  }
  for (const f of readdirSync(dir)) if (!keep.has(f)) rmSync(join(dir, f));
  return out;
}
