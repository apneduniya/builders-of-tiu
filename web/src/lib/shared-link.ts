/**
 * The address a Share button hands out. WhatsApp and most apps don't say where a visitor came from, so without this
 * tag a shared link counts as nobody's. Search engines still see one page (the canonical address has no query).
 */
export function sharedLink(address: string): string {
  const u = new URL(address);
  u.searchParams.set("utm_source", "share");
  return u.toString();
}
