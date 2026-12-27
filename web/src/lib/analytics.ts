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

/** What an error says can hold an address, or a piece of an answer with someone's email in it. */
const cleanMessage = (text: string) =>
  text
    .replace(/https?:\/\/[^\s"'`<>()]+/g, cleanUrl)
    .replace(/[^\s"'`<>()@]+@[^\s"'`<>()@]+\.\w+/g, "[email]");

/** An error as PostHog lists it: its words cleaned, wherever they are. */
type Thrown = { value?: unknown };
const cleanErrors = (list: unknown) =>
  Array.isArray(list)
    ? list.map((e: Thrown) => ({
        ...cleanEvent(e),
        ...(typeof e.value === "string" && { value: cleanMessage(e.value) }),
      }))
    : list;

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
        k === "$snapshot_data"
          ? v
          : k === "$exception_list"
            ? cleanErrors(v)
            : cleanEvent(v),
      ]),
    ) as T;
  return value;
}
