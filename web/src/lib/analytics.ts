/** Only the published site counts: not dev, previews or the browser tests. */
export const onLiveSite = (here: string, site: string | undefined) => {
  try {
    return !!site && new URL(site).origin === here;
  } catch {
    return false;
  }
};

/** Settings and claim pages are the owner's business: no clicks from there, and no query strings (sign-in results). */
export const PRIVATE_PAGES = /\/(me|claim|welcome)(\/|$|\?)/;

/** An address without its query, except where the visit came from. */
export function cleanUrl(raw: string): string {
  try {
    const u = new URL(raw);
    for (const k of [...u.searchParams.keys()])
      if (!/^(utm_\w+|ref)$/.test(k)) u.searchParams.delete(k);
    u.hash = "";
    return u.toString();
  } catch {
    return raw;
  }
}
