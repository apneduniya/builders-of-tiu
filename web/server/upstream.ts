// Outbound calls: GitHub OAuth (public data and the email address, nothing else) and LeetCode's public profile.
import { b64url, type Env, UA } from "./core";

const web = (env: Env) => env.GITHUB_WEB ?? "https://github.com";
const api = (env: Env) => env.GITHUB_API ?? "https://api.github.com";

export async function pkcePair(): Promise<{
  verifier: string;
  challenge: string;
}> {
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(48)));
  const challenge = b64url(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)),
  );
  return { verifier, challenge };
}

export function authorizeUrl(
  env: Env,
  redirectUri: string,
  state: string,
  challenge: string,
): string {
  const u = new URL("/login/oauth/authorize", web(env));
  u.searchParams.set("client_id", env.GITHUB_CLIENT_ID!);
  u.searchParams.set("redirect_uri", redirectUri);
  u.searchParams.set("state", state);
  u.searchParams.set("code_challenge", challenge);
  u.searchParams.set("code_challenge_method", "S256");
  u.searchParams.set("allow_signup", "false");
  // read-only: public information and the email addresses, never code or private repos
  u.searchParams.set("scope", "user:email");
  return u.toString();
}

export async function exchangeCode(
  env: Env,
  code: string,
  verifier: string,
  redirectUri: string,
): Promise<string> {
  const res = await fetch(new URL("/login/oauth/access_token", web(env)), {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "User-Agent": UA,
    },
    body: JSON.stringify({
      client_id: env.GITHUB_CLIENT_ID,
      client_secret: env.GITHUB_CLIENT_SECRET,
      code,
      code_verifier: verifier,
      redirect_uri: redirectUri,
    }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    access_token?: string;
    error?: string;
  };
  if (!res.ok || !data.access_token)
    throw new Error(`token exchange: ${data.error ?? res.status}`);
  return data.access_token;
}

export type GitHubIdentity = {
  node_id: string;
  login: string;
  email: string | null;
};

type GitHubEmail = { email?: string; primary?: boolean; verified?: boolean };
/** The address GitHub has checked and uses for them; null when there is none. */
export const primaryEmail = (list: unknown): string | null =>
  (Array.isArray(list) ? (list as GitHubEmail[]) : []).find(
    (e) => e?.primary && e.verified && typeof e.email === "string",
  )?.email ?? null;

export async function whoAmI(env: Env, token: string): Promise<GitHubIdentity> {
  const init = {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "User-Agent": UA,
      "X-GitHub-Api-Version": "2022-11-28",
    },
  };
  const [res, emails] = await Promise.all([
    fetch(new URL("/user", api(env)), init),
    // claiming works without it: they can refuse the permission, and GitHub can fail
    fetch(new URL("/user/emails", api(env)), init)
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null),
  ]);
  if (!res.ok) throw new Error(`user: ${res.status}`);
  const u = (await res.json()) as { node_id?: string; login?: string };
  if (!u.node_id || !u.login) throw new Error("user: missing id");
  return { node_id: u.node_id, login: u.login, email: primaryEmail(emails) };
}

/** Delete the grant straight away: we keep no token, and the app keeps no access. */
export async function revoke(env: Env, token: string): Promise<void> {
  await fetch(
    new URL(`/applications/${env.GITHUB_CLIENT_ID}/grant`, api(env)),
    {
      method: "DELETE",
      headers: {
        Authorization: `Basic ${btoa(`${env.GITHUB_CLIENT_ID}:${env.GITHUB_CLIENT_SECRET}`)}`,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
        "User-Agent": UA,
      },
      body: JSON.stringify({ access_token: token }),
    },
  ).catch(() => undefined);
}

export type OwnRepo = {
  name: string;
  description: string | null;
  stars: number;
  lang: string | null;
  homepage: string | null;
};
type GitHubRepo = {
  name: string;
  description: string | null;
  stargazers_count: number;
  language: string | null;
  homepage: string | null;
  fork: boolean;
  private: boolean;
};

/** Someone's own public repos, latest push first. Asked as the app, not as them: public data, no token of theirs. */
export async function publicRepos(env: Env, login: string): Promise<OwnRepo[]> {
  const out: OwnRepo[] = [];
  for (let page = 1; page <= 5; page++) {
    const u = new URL(
      `/users/${encodeURIComponent(login)}/repos?type=owner&sort=pushed&per_page=100&page=${page}`,
      api(env),
    );
    const res = await fetch(u, {
      headers: {
        // the preview has no GitHub app of its own, and this is public data
        ...(env.PREVIEW
          ? {}
          : {
              Authorization: `Basic ${btoa(`${env.GITHUB_CLIENT_ID}:${env.GITHUB_CLIENT_SECRET}`)}`,
            }),
        Accept: "application/vnd.github+json",
        "User-Agent": UA,
      },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`repos: ${res.status}`);
    const list = (await res.json()) as GitHubRepo[];
    for (const r of list)
      if (!r.fork && !r.private)
        out.push({
          name: r.name,
          description: r.description,
          stars: r.stargazers_count,
          lang: r.language,
          homepage: r.homepage || null,
        });
    if (list.length < 100) break;
  }
  return out;
}

export const LC_HANDLE = /^[A-Za-z0-9_-]{1,40}$/;

/** The LeetCode profile summary ("About me"), or null when the user doesn't exist. Throws when LeetCode can't be reached. */
export async function leetcodeSummary(
  env: Env,
  handle: string,
): Promise<string | null> {
  const res = await fetch(env.LEETCODE_API ?? "https://leetcode.com/graphql/", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Referer: "https://leetcode.com/",
      "User-Agent": UA,
    },
    body: JSON.stringify({
      query:
        "query($u:String!){matchedUser(username:$u){username profile{aboutMe}}}",
      variables: { u: handle },
    }),
  });
  if (!res.ok) throw new Error(`leetcode: ${res.status}`);
  const data = (await res.json()) as {
    data?: { matchedUser: { profile: { aboutMe: string | null } } | null };
  };
  if (!data.data) throw new Error("leetcode: bad response");
  return data.data.matchedUser
    ? (data.data.matchedUser.profile.aboutMe ?? "")
    : null;
}

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I

/** A one-time code for the LeetCode summary: tiu-XXXX-XXXX, without look-alike characters. */
export function code(): string {
  const r = crypto.getRandomValues(new Uint8Array(8));
  const c = [...r].map((x) => ALPHABET[x % ALPHABET.length]).join("");
  return `tiu-${c.slice(0, 4)}-${c.slice(4)}`;
}
