// GitHub App for verified private work (Tier 2, ADR 0008). Permissions: Metadata read only.
import { b64url, type Env, UA } from "./core";

export const appConfigured = (env: Env) =>
  !!(env.GITHUB_APP_ID && env.GITHUB_APP_PRIVATE_KEY);

function pemToDer(pem: string): ArrayBuffer {
  const b = atob(pem.replace(/-----[^-]+-----/g, "").replace(/\s+/g, ""));
  return Uint8Array.from(b, (c) => c.charCodeAt(0)).buffer;
}

/** RS256 app JWT, 9 minutes. The key secret is PKCS#8 PEM (`openssl pkcs8 -topk8 -nocrypt`). */
export async function appJwt(env: Env, now = Date.now()): Promise<string> {
  const enc = new TextEncoder();
  const iat = Math.floor(now / 1000) - 60;
  const head = `${b64url(enc.encode(JSON.stringify({ alg: "RS256", typ: "JWT" })))}.${b64url(enc.encode(JSON.stringify({ iat, exp: iat + 540, iss: env.GITHUB_APP_ID })))}`;
  const key = await crypto.subtle.importKey(
    "pkcs8",
    pemToDer(env.GITHUB_APP_PRIVATE_KEY!),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return `${head}.${b64url(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, enc.encode(head)))}`;
}

const api = (env: Env) => env.GITHUB_API ?? "https://api.github.com";

/** Who an installation belongs to, or null when it doesn't exist. */
export async function installationAccount(
  env: Env,
  id: number,
): Promise<{ node_id: string; type: string } | null> {
  const res = await fetch(new URL(`/app/installations/${id}`, api(env)), {
    headers: {
      Authorization: `Bearer ${await appJwt(env)}`,
      Accept: "application/vnd.github+json",
      "User-Agent": UA,
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`installation: ${res.status}`);
  const d = (await res.json()) as {
    account?: { node_id: string; type: string };
  };
  return d.account ?? null;
}

/** Takes the app off someone's account. False when it may still be there: GitHub didn't answer, twice. */
export async function uninstall(env: Env, id: number): Promise<boolean> {
  let why = "";
  for (let tries = 0; tries < 2; tries++) {
    try {
      const res = await fetch(new URL(`/app/installations/${id}`, api(env)), {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${await appJwt(env)}`,
          Accept: "application/vnd.github+json",
          "User-Agent": UA,
          "X-GitHub-Api-Version": "2022-11-28",
        },
        signal: AbortSignal.timeout(5_000),
      });
      // 404: they had removed it on GitHub themselves
      if (res.ok || res.status === 404) return true;
      why = String(res.status);
    } catch (e) {
      why = (e as Error).message;
    }
  }
  console.error("uninstall", why);
  return false;
}
