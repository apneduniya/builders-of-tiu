// The site's database, over Cloudflare's API. SITE_DB_ID points at another one (the preview's); unset is the live site's.
const DB = process.env.SITE_DB_ID || "2df9536a-d837-4447-b959-6b1a0e245cfe"; // web/wrangler.toml

let account: string | null = null;
export async function cf<T>(path: string, init?: RequestInit, ms = 15_000): Promise<T> {
  const res = await fetch(`https://api.cloudflare.com/client/v4${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(ms),
  });
  const body = (await res.json().catch(() => null)) as { success: boolean; result: T; errors?: { message: string }[] } | null;
  if (!body?.success) throw new Error(`cloudflare ${res.status}: ${body?.errors?.map((e) => e.message).join("; ") ?? "no answer"}`);
  return body.result;
}

/** Now and then the network drops a question that is normally answered in under a second. */
const PATIENCE = 4_000;

/**
 * One statement; values go in as parameters (?1, ?2), never into the text. One that only reads is asked again when no answer
 * comes, so someone who has just joined doesn't wait half a minute for it. One that writes may have been carried out.
 */
export async function sql<T>(query: string, ...params: (string | number | null)[]): Promise<T[]> {
  account ??= process.env.CLOUDFLARE_ACCOUNT_ID ?? (await cf<{ id: string }[]>("/accounts"))[0]!.id;
  const ask = (ms?: number) => cf<{ results: T[] }[]>(`/accounts/${account}/d1/database/${DB}/query`, { method: "POST", body: JSON.stringify({ sql: query, params }) }, ms);
  const [r] = /^\s*SELECT\b/i.test(query) ? await ask(PATIENCE).catch(() => ask()) : await ask();
  return r?.results ?? [];
}
