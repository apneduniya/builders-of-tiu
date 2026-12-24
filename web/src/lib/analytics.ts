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
