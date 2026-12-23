import { BASE } from "./base";

/** The address the site is published at, without a trailing slash. */
export const ORIGIN = (
  process.env.SITE_URL || "https://buildersof.tech"
).replace(/\/$/, "");
/** The same, plus the path it is served under. */
export const SITE = ORIGIN + BASE;
