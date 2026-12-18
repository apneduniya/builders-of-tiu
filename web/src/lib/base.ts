/** The path the site is served under (next.config basePath). Next adds it to links; raw URLs need it added. */
export const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
export const asset = (path: string) => `${BASE}${path}`;
