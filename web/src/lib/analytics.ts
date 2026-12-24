/** Only the published site counts: not dev, previews or the browser tests. */
export const onLiveSite = (here: string, site: string | undefined) => {
  try {
    return !!site && new URL(site).origin === here;
  } catch {
    return false;
  }
};

/** An address without its query, except where the visit came from and how a sign-in ended (`r`, a fixed word). */
export function cleanUrl(raw: string): string {
  try {
    const u = new URL(raw);
    for (const k of [...u.searchParams.keys()])
      if (!/^(utm_\w+|ref|r)$/.test(k)) u.searchParams.delete(k);
    u.hash = "";
    return u.toString();
  } catch {
    return raw;
  }
}

/**
 * Cleans every address in an event, however deep, and the ones used as names (heatmaps are kept per address).
 * A recording's own data is left alone: the recorder cleans its addresses itself (maskCapturedNetworkRequestFn).
 */
export function cleanEvent<T>(value: T): T {
  if (typeof value === "string")
    return (/^https?:\/\//.test(value) ? cleanUrl(value) : value) as T;
  if (Array.isArray(value)) return value.map(cleanEvent) as T;
  if (value && Object.getPrototypeOf(value) === Object.prototype)
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [
        cleanEvent(k),
        k === "$snapshot_data" ? v : cleanEvent(v),
      ]),
    ) as T;
  return value;
}
