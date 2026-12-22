export const nf = new Intl.NumberFormat("en-IN");
export const score1 = (n: number) => n.toFixed(1);
/** BQ is shown with one decimal, like a 10-point grade. */
export const bq1 = (n: number) => n.toFixed(1);
export const plural = (n: number, one: string, many = `${one}s`) =>
  `${nf.format(n)} ${n === 1 ? one : many}`;

/** "https://www.alice.dev/work" -> "alice.dev/work", for showing a portfolio link as text. */
export const siteLabel = (url: string) =>
  url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

/** A name typed in capitals reads as shouting: show it in title case. Names with any lowercase stay as typed. */
export const displayName = (name: string) =>
  /[a-z]/.test(name)
    ? name
    : name
        .toLowerCase()
        .replace(/(^|[\s'-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
