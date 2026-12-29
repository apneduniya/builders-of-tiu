// Tier 2 of claimed profiles (ADR 0008): weekly private commit counts for students who installed the
// "Builders of TIU" GitHub App on repos they chose. The app has Metadata: read only, so it can't read code.
// We keep only which weeks had real commits; no repo names, no line counts, nothing else.
import { createSign } from "node:crypto";
import { chmod } from "node:fs/promises";
import type { ClaimsFile } from "./claims";
import { paths, readJson, writeJson } from "./lib/paths";

export type PrivateWork = Record<string, { fetchedAt: string; weeks: string[]; repos: number }>;
export const privateWorkPath = `${paths.private}/private-work.json`;

const API = process.env.GITHUB_API ?? "https://api.github.com";
const UA = "BuildersOfTIU (+https://buildersof.tech)";

/** A GitHub App JWT (RS256, 9 minutes). */
export function appJwt(appId: string, pem: string, now = Date.now()): string {
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const iat = Math.floor(now / 1000) - 60;
  const head = `${b64({ alg: "RS256", typ: "JWT" })}.${b64({ iat, exp: iat + 540, iss: appId })}`;
  return `${head}.${createSign("RSA-SHA256").update(head).sign(pem, "base64url")}`;
}

async function gh<T>(path: string, token: string, init: RequestInit = {}): Promise<{ status: number; data: T }> {
  const res = await fetch(new URL(path, API), {
    ...init,
    headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "User-Agent": UA, "X-GitHub-Api-Version": "2022-11-28" },
    signal: AbortSignal.timeout(30_000),
  });
  if (res.status >= 400) throw new Error(`${path}: ${res.status}`);
  return { status: res.status, data: (res.status === 204 ? null : await res.json().catch(() => null)) as T };
}

type Week = { w: number; a: number; d: number; c: number };
type Contributor = { author: { node_id: string } | null; weeks: Week[] };

/**
 * Weeks (start dates) where the owner made real commits: at least one commit and more than two changed
 * lines per commit on average, the same "not trivial" bar as public commits (SCORING.md filter 6).
 * Only the last 52 weeks; repos over 10k commits report no line counts, so their weeks count on commits alone.
 */
export function realWeeks(contributors: Contributor[], nodeId: string, now = Date.now()): string[] {
  const me = contributors.find((c) => c.author?.node_id === nodeId);
  const since = now - 365 * 86_400_000;
  return (me?.weeks ?? [])
    .filter((w) => w.c > 0 && w.w * 1000 >= since && (w.a + w.d === 0 || w.a + w.d > 2 * w.c))
    .map((w) => new Date(w.w * 1000).toISOString().slice(0, 10));
}

/** Throws while GitHub is still counting: that says nothing about the weeks we have. */
async function stats(owner: string, repo: string, token: string): Promise<Contributor[]> {
  for (let i = 0; i < 4; i++) {
    if (i) await Bun.sleep(3_000 * i);
    const r = await gh<Contributor[]>(`/repos/${owner}/${repo}/stats/contributors`, token);
    if (r.status === 204) return []; // an empty repo
    if (r.status === 200 && Array.isArray(r.data)) return r.data;
  }
  throw new Error("GitHub is still counting");
}

type Listed = { name: string; private: boolean; fork: boolean; owner: { login: string; node_id: string } };
async function reposOf(token: string): Promise<Listed[]> {
  const all: Listed[] = [];
  for (let page = 1; page <= 20; page++) {
    const { data } = await gh<{ repositories: Listed[] }>(`/installation/repositories?per_page=100&page=${page}`, token);
    all.push(...data.repositories);
    if (data.repositories.length < 100) break;
  }
  return all;
}

export async function collect(claims: ClaimsFile, appId: string, pem: string): Promise<PrivateWork> {
  const out: PrivateWork = {};
  for (const c of claims.claims) {
    if (!c.app_installation_id) continue;
    try {
      const jwt = appJwt(appId, pem);
      const { data: tok } = await gh<{ token: string }>(`/app/installations/${c.app_installation_id}/access_tokens`, jwt, { method: "POST" });
      const list = await reposOf(tok.token);
      const weeks = new Set<string>();
      let repos = 0;
      // the student's own private repos only: public work is already counted, and org repos stay out
      for (const r of list.filter((r) => r.private && !r.fork && r.owner.node_id === c.github_id)) {
        repos++;
        for (const w of realWeeks(await stats(r.owner.login, r.name, tok.token), c.github_id)) weeks.add(w);
      }
      out[c.github_id] = { fetchedAt: new Date().toISOString(), weeks: [...weeks].sort(), repos };
    } catch (e) {
      console.error(`private work ${c.login}: ${(e as Error).message}`);
    }
  }
  return out;
}

async function main() {
  const appId = process.env.GITHUB_APP_ID;
  const keyFile = process.env.GITHUB_APP_KEY_FILE ?? `${process.env.HOME}/.secrets/tiu-github-app.pem`;
  if (!appId || !(await Bun.file(keyFile).exists())) {
    console.log("private work: GitHub App not set up, skipping");
    return;
  }
  const { readClaims } = await import("./build");
  const claims = await readClaims();
  if (!claims) return;
  const prev = await readJson<PrivateWork>(privateWorkPath, {});
  const next = await collect(claims, appId, await Bun.file(keyFile).text());
  // keep the last good numbers for anyone GitHub failed on this time, unless they removed the app
  const keep = new Set(claims.claims.filter((c) => c.app_installation_id).map((c) => c.github_id));
  const merged: PrivateWork = {};
  for (const id of keep) if (next[id] ?? prev[id]) merged[id] = next[id] ?? prev[id]!;
  await writeJson(privateWorkPath, merged); // the build may be reading it
  await chmod(privateWorkPath, 0o600);
  console.log(`private work: ${Object.keys(merged).length} verified`);
}

if (import.meta.main) await main();
