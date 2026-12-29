// What the project form needs from GitHub and the open web (functions/api/me/projects.ts).
import { type Env, UA } from "./core";

export type RepoFacts = {
  /** owner/name, as GitHub spells it */
  full: string;
  name: string;
  homepage: string | null;
  stars: number;
  lang: string | null;
};
type GitHubRepo = {
  full_name: string;
  name: string;
  homepage: string | null;
  stargazers_count: number;
  language: string | null;
  private: boolean;
  owner: { login: string };
};

/** GitHub, asked as the app: public data, no token of theirs. */
export async function github(env: Env, path: string, accept = "json") {
  return fetch(new URL(path, env.GITHUB_API ?? "https://api.github.com"), {
    headers: {
      ...(env.PREVIEW
        ? {}
        : {
            Authorization: `Basic ${btoa(`${env.GITHUB_CLIENT_ID}:${env.GITHUB_CLIENT_SECRET}`)}`,
          }),
      Accept: `application/vnd.github.${accept === "json" ? "" : "raw+"}json`,
      "User-Agent": UA,
    },
    signal: AbortSignal.timeout(10_000),
  });
}

/** A public repo this person owns or has written part of; a reason when it isn't one. Throws when GitHub doesn't answer. */
export async function theirs(
  env: Env,
  login: string,
  repo: string,
): Promise<RepoFacts | "missing" | "not-yours"> {
  const res = await github(env, `/repos/${repo}`);
  if (res.status === 404 || res.status === 451) return "missing";
  if (!res.ok) throw new Error(`repo: ${res.status}`);
  const r = (await res.json()) as GitHubRepo;
  if (r.private) return "missing";
  const me = login.toLowerCase();
  if (r.owner.login.toLowerCase() !== me) {
    // one of their commits: the list of contributors comes a hundred at a time, most commits first
    const by = await github(
      env,
      `/repos/${r.full_name}/commits?author=${encodeURIComponent(login)}&per_page=1`,
    );
    // 409: there are no commits at all
    if (!by.ok && by.status !== 409) throw new Error(`commits: ${by.status}`);
    if (!by.ok || !((await by.json()) as unknown[]).length) return "not-yours";
  }
  return {
    full: r.full_name,
    name: r.name,
    homepage: r.homepage || null,
    stars: r.stargazers_count,
    lang: r.language,
  };
}

/** What GitHub calls a repo now, in lower case: it knows one by its old names too. Null when it doesn't say. */
export const nameNow = (env: Env, repo: string): Promise<string | null> =>
  github(env, `/repos/${repo}`)
    .then(async (r) =>
      r.ok ? ((await r.json()) as GitHubRepo).full_name.toLowerCase() : null,
    )
    .catch(() => null);

/** Its README as text; empty when there is none. */
export async function readme(env: Env, full: string): Promise<string> {
  const res = await github(env, `/repos/${full}/readme`, "raw").catch(
    () => null,
  );
  return res?.ok ? (await res.text()).slice(0, 200_000) : "";
}

/**
 * Where an address leads, or null when nothing answers there. A slow answer counts: free hosts take half a minute to wake up. So does a login or
 * a bot check. What doesn't is a page that isn't there, a server that fails, and a name nobody owns.
 */
export async function opens(
  env: Env,
  link: string,
  own: string,
): Promise<string | null> {
  if (new URL(link).hostname === own) return link;
  const url = env.LINKS
    ? `${env.LINKS}/__open?u=${encodeURIComponent(link)}`
    : link;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "text/html,*/*" },
      signal: AbortSignal.timeout(9_000),
    });
    await res.body?.cancel();
    if (res.status === 404 || res.status === 410 || res.status >= 500)
      return null;
    return (!env.LINKS && res.url) || link;
  } catch (e) {
    return (e as Error).name === "TimeoutError" ? link : null;
  }
}

/** Whether Google warns people about any of these. Without a key, or an answer, the pipeline's own check still follows. */
export async function dangerous(env: Env, links: string[]): Promise<boolean> {
  if (!env.SAFE_BROWSING_API_KEY) return false;
  const res = await fetch(
    "https://safebrowsing.googleapis.com/v4/threatMatches:find",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": env.SAFE_BROWSING_API_KEY,
      },
      body: JSON.stringify({
        client: { clientId: "builders-of-tiu", clientVersion: "1" },
        threatInfo: {
          threatTypes: ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE"],
          platformTypes: ["ANY_PLATFORM"],
          threatEntryTypes: ["URL"],
          threatEntries: links.map((url) => ({ url })),
        },
      }),
      signal: AbortSignal.timeout(5_000),
    },
  ).catch(() => null);
  if (!res?.ok) return false;
  return !!((await res.json()) as { matches?: unknown[] }).matches?.length;
}

const str = (b: Uint8Array, at: number, n: number) =>
  String.fromCharCode(...b.subarray(at, at + n));

/** What a picture really is and how large it draws, read from the file itself, whatever it says it is; null when it isn't one. */
export function pictureOf(
  b: Uint8Array,
): { type: "webp" | "jpg"; width: number; height: number } | null {
  const d = new DataView(b.buffer, b.byteOffset, b.byteLength);
  try {
    if (str(b, 0, 4) === "RIFF" && str(b, 8, 4) === "WEBP") {
      const kind = str(b, 12, 4);
      if (kind === "VP8 ")
        return {
          type: "webp",
          width: d.getUint16(26, true) & 0x3fff,
          height: d.getUint16(28, true) & 0x3fff,
        };
      if (kind === "VP8L") {
        const n = d.getUint32(21, true);
        return {
          type: "webp",
          width: (n & 0x3fff) + 1,
          height: ((n >>> 14) & 0x3fff) + 1,
        };
      }
      if (kind === "VP8X")
        return {
          type: "webp",
          width: (d.getUint32(24, true) & 0xffffff) + 1,
          height: (d.getUint32(26, true) >>> 8) + 1,
        };
      return null;
    }
    if (d.getUint16(0) !== 0xffd8) return null;
    // from one marker to the next, until the one that holds the size
    for (let at = 2; ; ) {
      if (b[at] !== 0xff) return null;
      const marker = d.getUint8(at + 1);
      if (
        marker >= 0xc0 &&
        marker <= 0xcf &&
        ![0xc4, 0xc8, 0xcc].includes(marker)
      )
        return {
          type: "jpg",
          height: d.getUint16(at + 5),
          width: d.getUint16(at + 7),
        };
      const size = d.getUint16(at + 2);
      if (size < 2) return null;
      at += 2 + size;
    }
  } catch {
    // it ends before it says
    return null;
  }
}

/** A body of at most this many bytes, or null: it stops reading there, whatever length it was said to have. */
export async function bytes(
  req: Request,
  most: number,
): Promise<Uint8Array | null> {
  const parts: Uint8Array[] = [];
  let size = 0;
  const reader = req.body?.getReader();
  for (let r = await reader?.read(); r && !r.done; r = await reader!.read()) {
    size += r.value.length;
    if (size > most) {
      await reader!.cancel();
      return null;
    }
    parts.push(r.value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const p of parts) {
    all.set(p, at);
    at += p.length;
  }
  return all;
}

/** The file the pipeline keeps its own picture of a repo in (pipeline/src/projects.ts). */
export const shotFile = (full: string) =>
  `projects/${full
    .toLowerCase()
    .replace("/", "--")
    .replace(/[^a-z0-9_-]+/g, "-")}.webp`;
