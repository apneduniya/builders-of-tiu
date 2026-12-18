// Talking to the claim API from the browser.

export type Me = {
  personId: string;
  login: string;
  claimedAt: string;
  classOf: number | null;
  dept: string | null;
  linkedin: string | null;
  leetcode: string | null;
  leetcodeVerifiedAt: string | null;
  hidden: boolean;
  /** when the GitHub App for verified private work was installed, or null */
  privateVerifiedAt: string | null;
  challenge: {
    handle: string;
    code: string;
    expiresAt: number;
    queued: boolean;
  } | null;
};

export async function api<T>(
  path: string,
  init?: RequestInit,
): Promise<{
  ok: boolean;
  status: number;
  data: T & { message?: string; field?: string };
}> {
  const r = await fetch(path, {
    credentials: "same-origin",
    ...init,
    headers: init?.body
      ? { "Content-Type": "application/json", ...init.headers }
      : init?.headers,
  });
  const data = (await r.json().catch(() => ({}))) as T & {
    message?: string;
    field?: string;
  };
  return { ok: r.ok, status: r.status, data };
}
