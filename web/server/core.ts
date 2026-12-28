// Shared helpers for the claim API (Cloudflare Pages Functions under functions/api).
// docs/specs/claim-profile.md §4. No tokens, names or IP addresses are ever stored; the email only on a claim (ADR 0013).

export interface Env {
  DB: D1Database;
  /** releases and pictures (ADR 0015) */
  DATA: R2Bucket;
  /** the tabs that are open (server/live.ts) */
  LIVE: DurableObjectNamespace;
  /** what the pipeline signs a release with */
  RELEASE_KEY?: string;
  /** set on the preview, which search engines must leave alone */
  PREVIEW?: string;
  /** set to send every answer whole, also to a browser that has it (docs/OPERATIONS.md) */
  SEND_WHOLE?: string;
  GITHUB_CLIENT_ID?: string;
  GITHUB_CLIENT_SECRET?: string;
  SESSION_KEY?: string;
  /** Tier 2 (ADR 0008): the GitHub App for verified private work */
  GITHUB_APP_ID?: string;
  GITHUB_APP_PRIVATE_KEY?: string;
  /** PostHog's event host; the US one unless set (functions/api/p) */
  POSTHOG_HOST?: string;
  /** test hooks: point the outbound calls at a local mock */
  GITHUB_WEB?: string;
  GITHUB_API?: string;
  LEETCODE_API?: string;
  /** answers for links people give us, in tests */
  LINKS?: string;
  /** Google Safe Browsing: links people add are checked before they show (server/projects.ts) */
  SAFE_BROWSING_API_KEY?: string;
}

export type Ctx = EventContext<Env, string, Record<string, unknown>> & {
  /** redraws the pages that show this (src/lib/release.ts names the tags) */
  redraw: (tags: string[]) => Promise<void>;
};

export const COOKIE = {
  session: "s",
  hint: "bt_in",
  oauth: "oa",
  join: "j",
} as const;
const DAY = 86_400;

export const configured = (env: Env) =>
  !!(
    env.GITHUB_CLIENT_ID &&
    env.GITHUB_CLIENT_SECRET &&
    env.SESSION_KEY &&
    env.SESSION_KEY.length >= 32
  );

// ---------- encoding ----------
const enc = new TextEncoder();
export function b64url(bytes: ArrayBuffer | Uint8Array): string {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = "";
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromB64url(s: string): Uint8Array {
  const pad =
    s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4);
  return Uint8Array.from(atob(pad), (c) => c.charCodeAt(0));
}
export function randomToken(bytes = 32): string {
  return b64url(crypto.getRandomValues(new Uint8Array(bytes)));
}
export async function sha256(s: string): Promise<string> {
  return b64url(await crypto.subtle.digest("SHA-256", enc.encode(s)));
}

// ---------- signed values (session, OAuth state, pending join) ----------
async function hmacKey(secret: string) {
  return crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

/** `payload.signature`, payload is base64url JSON with an `exp` (unix seconds) and a purpose tag. */
export async function sign(
  secret: string,
  purpose: string,
  data: Record<string, unknown>,
  ttlSeconds: number,
): Promise<string> {
  const body = b64url(
    enc.encode(
      JSON.stringify({
        ...data,
        _p: purpose,
        exp: Math.floor(Date.now() / 1000) + ttlSeconds,
      }),
    ),
  );
  const sig = await crypto.subtle.sign(
    "HMAC",
    await hmacKey(secret),
    enc.encode(body),
  );
  return `${body}.${b64url(sig)}`;
}

export async function verify<T>(
  secret: string,
  purpose: string,
  token: string | undefined,
): Promise<T | null> {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  try {
    const ok = await crypto.subtle.verify(
      "HMAC",
      await hmacKey(secret),
      fromB64url(sig),
      enc.encode(body),
    );
    if (!ok) return null;
    const data = JSON.parse(new TextDecoder().decode(fromB64url(body))) as {
      _p?: string;
      exp?: number;
    };
    if (data._p !== purpose || !data.exp || data.exp < Date.now() / 1000)
      return null;
    return data as T;
  } catch {
    return null;
  }
}

// ---------- cookies ----------
export function cookies(req: Request): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of (req.headers.get("cookie") ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0)
      out[part.slice(0, i).trim()] = decodeURIComponent(
        part.slice(i + 1).trim(),
      );
  }
  return out;
}

export function setCookie(
  req: Request,
  name: string,
  value: string,
  maxAge: number,
  opts: { httpOnly?: boolean; path?: string } = {},
): string {
  const secure = new URL(req.url).protocol === "https:";
  return [
    `${name}=${encodeURIComponent(value)}`,
    `Path=${opts.path ?? "/"}`,
    `Max-Age=${maxAge}`,
    "SameSite=Lax",
    opts.httpOnly === false ? "" : "HttpOnly",
    secure ? "Secure" : "",
  ]
    .filter(Boolean)
    .join("; ");
}
export const clearCookie = (
  req: Request,
  name: string,
  opts: { httpOnly?: boolean; path?: string } = {},
) => setCookie(req, name, "", 0, opts);

// ---------- responses ----------
const NO_STORE = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};

export function json(
  data: unknown,
  status = 200,
  setCookies: string[] = [],
): Response {
  const h = new Headers({ ...NO_STORE, "Content-Type": "application/json" });
  for (const c of setCookies) h.append("Set-Cookie", c);
  return new Response(JSON.stringify(data), { status, headers: h });
}

export function redirect(
  req: Request,
  path: string,
  setCookies: string[] = [],
): Response {
  const h = new Headers({
    ...NO_STORE,
    Location: new URL(path, req.url).toString(),
  });
  for (const c of setCookies) h.append("Set-Cookie", c);
  return new Response(null, { status: 302, headers: h });
}

export const error = (code: string, status: number, message: string) =>
  json({ error: code, message }, status);

/** Writes must come from our own pages (CSRF): same-origin Origin header, JSON body. */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  return !!origin && origin === new URL(req.url).origin;
}

export async function body<T>(req: Request, max = 4_000): Promise<T | null> {
  if (!(req.headers.get("content-type") ?? "").includes("application/json"))
    return null;
  const text = await req.text();
  if (text.length > max) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

// ---------- rate limits (per hashed IP or account, per hour; rows expire) ----------
const sweep = (env: Env, hour: number) =>
  env.DB.prepare("DELETE FROM rate WHERE win < ?1").bind(hour - 2);

export async function limited(
  env: Env,
  req: Request,
  bucket: string,
  max: number,
  who?: string,
): Promise<boolean> {
  const hour = Math.floor(Date.now() / 3_600_000);
  const day = Math.floor(hour / 24);
  const subject =
    who ??
    (
      await sha256(`${day}:${req.headers.get("cf-connecting-ip") ?? "local"}`)
    ).slice(0, 22);
  const key = `${bucket}:${subject}`;
  const row = await env.DB.prepare(
    "INSERT INTO rate (key, win, count) VALUES (?1, ?2, 1) ON CONFLICT(key, win) DO UPDATE SET count = count + 1 RETURNING count",
  )
    .bind(key, hour)
    .first<{ count: number }>();
  if (Math.random() < 0.05) await sweep(env, hour).run();
  return (row?.count ?? 0) > max;
}

// ---------- the people the site lists (written with every release) ----------
export type IndexPerson = {
  name: string;
  github: string | null;
  website: string | null;
  avatar: boolean;
  rank: number | null;
  claimed: boolean;
  privateWeeks: number;
};
export type ClaimIndex = {
  byNode: Record<string, string>;
  people: Record<string, IndexPerson>;
};

export async function claimIndex(env: Env): Promise<ClaimIndex> {
  const o = await env.DATA.get("claim-index.json");
  if (!o) throw new Error("claim index: no release has been published");
  return o.json<ClaimIndex>();
}

/**
 * Where someone's page is now. `person_id` is where it was when they claimed, and stays: their pictures are kept under it.
 * The page moves when they change their GitHub username. Not listed yet, or no answer: the one they claimed.
 */
export const pageOf = async (
  env: Env,
  c: Pick<ClaimRow, "github_id" | "person_id">,
): Promise<string> =>
  (await claimIndex(env).catch(() => null))?.byNode[c.github_id] ?? c.person_id;

// ---------- session ----------
export type Session = { g: string; p: string; v: number };
export type ClaimRow = {
  github_id: string;
  person_id: string;
  login: string;
  claimed_at: string;
  consent_version: string;
  adult_confirmed_at: string;
  class_of: number | null;
  dept: string | null;
  linkedin: string | null;
  leetcode: string | null;
  leetcode_verified_at: string | null;
  hidden: number;
  app_installation_id: number | null;
  app_installed_at: string | null;
  v: number;
  updated_at: string;
  /** the order people claimed in, 1 first (migrations/0003) */
  number: number | null;
  /** JSON list of repo names (migrations/0008) */
  pins: string | null;
  /** what those repos' cards say (migrations/0009) */
  pin_cards: string | null;
  /** for Adarsh only: never returned by the API (migrations/0005) */
  email: string | null;
};

export const SESSION_DAYS = 30;

export async function sessionCookies(
  env: Env,
  req: Request,
  row: Pick<ClaimRow, "github_id" | "person_id" | "v">,
  page = row.person_id,
): Promise<string[]> {
  const token = await sign(
    env.SESSION_KEY!,
    "session",
    { g: row.github_id, p: row.person_id, v: row.v },
    SESSION_DAYS * DAY,
  );
  return [
    setCookie(req, COOKIE.session, token, SESSION_DAYS * DAY),
    // readable by the page: which profile is "you" (a public id, never a secret)
    hintCookie(req, page),
  ];
}

const hintCookie = (req: Request, page: string) =>
  setCookie(req, COOKIE.hint, page, SESSION_DAYS * DAY, { httpOnly: false });

/** For a browser that signed in before their page moved. */
export const movedHint = (req: Request, page: string) => {
  const hint = cookies(req)[COOKIE.hint];
  return hint && hint !== page ? [hintCookie(req, page)] : [];
};

export const signOutCookies = (req: Request) => [
  clearCookie(req, COOKIE.session),
  clearCookie(req, COOKIE.hint, { httpOnly: false }),
];

/** What the session cookie says, if we signed it and it hasn't expired. They are signed in only if `v` is still their claim's. */
export async function signedSession(
  env: Env,
  req: Request,
): Promise<Session | null> {
  if (!configured(env)) return null;
  return verify<Session>(
    env.SESSION_KEY!,
    "session",
    cookies(req)[COOKIE.session],
  );
}

/** The claim a session belongs to, null when it no longer stands (unclaimed since, or signed out everywhere). */
export async function claimWith(
  env: Env,
  s: Session,
  /** what else the route asks for in the same trip to the database; nothing of it may be used without a claim */
  more: D1PreparedStatement[],
): Promise<{ c: ClaimRow | null; rest: D1Result[] }> {
  const [claim, ...rest] = await env.DB.batch([
    env.DB.prepare("SELECT * FROM claims WHERE github_id = ?1").bind(s.g),
    ...more,
  ]);
  const row = claim?.results[0] as ClaimRow | undefined;
  return { c: row && row.v === s.v ? row : null, rest };
}

/** Where this hour's count for one person is kept. */
export type Rate = { key: string; win: number; max: number };

/**
 * claimWith and limited in one trip. A session that no longer stands isn't counted. A write in `more` runs before anyone
 * has looked at the answer, so its own SQL must hold it back: the session's `v` and the count, as in functions/api/me.ts.
 */
export async function claimWithin(
  env: Env,
  s: Session | null,
  bucket: string,
  max: number,
  more: (s: Session, rate: Rate) => D1PreparedStatement[] = () => [],
): Promise<{ c: ClaimRow | null; busy: boolean; rest: D1Result[] }> {
  if (!s) return { c: null, busy: false, rest: [] };
  const rate = {
    key: `${bucket}:${s.g}`,
    win: Math.floor(Date.now() / 3_600_000),
    max,
  };
  const { c, rest } = await claimWith(env, s, [
    env.DB.prepare(
      "INSERT INTO rate (key, win, count) SELECT ?1, ?2, 1 FROM claims WHERE github_id = ?3 AND v = ?4 ON CONFLICT(key, win) DO UPDATE SET count = count + 1 RETURNING count",
    ).bind(rate.key, rate.win, s.g, s.v),
    ...more(s, rate),
    // last, so nobody counts on its place
    ...(Math.random() < 0.05 ? [sweep(env, rate.win)] : []),
  ]);
  const [counted, ...others] = rest;
  const { count } = (counted?.results[0] ?? { count: 0 }) as { count: number };
  return { c, busy: count > max, rest: others };
}

/** The signed-in owner's claim, or null (expired, tampered, unclaimed since, or signed out everywhere). */
export async function currentClaim(
  env: Env,
  req: Request,
): Promise<ClaimRow | null> {
  const s = await signedSession(env, req);
  if (!s) return null;
  const row = await env.DB.prepare("SELECT * FROM claims WHERE github_id = ?1")
    .bind(s.g)
    .first<ClaimRow>();
  return row && row.v === s.v ? row : null;
}

export const CONSENT_VERSION = "2026-12-24";
export const UA = "BuildersOfTIU (+https://buildersof.tech)";
