// What the project form needs from GitHub and the open web (functions/api/me/projects.ts).
import { type Env, UA } from "./core";

export type RepoFacts = {
  /** owner/name, as GitHub spells it */
  full: string;
  name: string;
  description: string | null;
  homepage: string | null;
  stars: number;
  lang: string | null;
};
type GitHubRepo = {
  full_name: string;
  name: string;
  description: string | null;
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
    const by = await github(
      env,
      `/repos/${r.full_name}/contributors?per_page=100`,
    );
    if (!by.ok) throw new Error(`contributors: ${by.status}`);
    const list =
      by.status === 204 ? [] : ((await by.json()) as { login?: string }[]);
    if (!list.some((c) => c.login?.toLowerCase() === me)) return "not-yours";
  }
  return {
    full: r.full_name,
    name: r.name,
    description: r.description,
    homepage: r.homepage || null,
    stars: r.stargazers_count,
    lang: r.language,
  };
}

/** Its README as text; empty when there is none. */
export async function readme(env: Env, full: string): Promise<string> {
  const res = await github(env, `/repos/${full}/readme`, "raw").catch(
    () => null,
  );
  return res?.ok ? (await res.text()).slice(0, 200_000) : "";
}

/**
 * Whether something answers at an address. A slow answer counts: free hosts take half a minute to wake up. So does a login or
 * a bot check. What doesn't is a page that isn't there, a server that fails, and a name nobody owns.
 */
export async function opens(env: Env, link: string, own: string) {
  if (new URL(link).hostname === own) return true;
  const url = env.LINKS
    ? `${env.LINKS}/__open?u=${encodeURIComponent(link)}`
    : link;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "text/html,*/*" },
      signal: AbortSignal.timeout(9_000),
    });
    await res.body?.cancel();
    return !(res.status === 404 || res.status === 410 || res.status >= 500);
  } catch (e) {
    return (e as Error).name === "TimeoutError";
  }
}

/** Whether Google warns people about it. Without a key, or an answer, the pipeline's own check still follows. */
export async function dangerous(env: Env, link: string): Promise<boolean> {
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
          threatEntries: [{ url: link }],
        },
      }),
      signal: AbortSignal.timeout(5_000),
    },
  ).catch(() => null);
  if (!res?.ok) return false;
  return !!((await res.json()) as { matches?: unknown[] }).matches?.length;
}

/** The kind of picture a file really is, by its first bytes, whatever it says it is. */
export function pictureType(b: Uint8Array): "webp" | "jpg" | null {
  const at = (i: number, s: string) =>
    [...s].every((c, j) => b[i + j] === c.charCodeAt(0));
  if (at(0, "RIFF") && at(8, "WEBP")) return "webp";
  return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? "jpg" : null;
}

/** The file the pipeline keeps its own picture of a repo in (pipeline/src/projects.ts). */
export const shotFile = (full: string) =>
  `projects/${full
    .toLowerCase()
    .replace("/", "--")
    .replace(/[^a-z0-9_-]+/g, "-")}.webp`;
