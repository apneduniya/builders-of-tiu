// Nobody is newer than the build itself. The Pages Function of the same address (functions/api/new.ts) answers on the live
// site; this file is for wherever the site is served without functions (previews, the browser tests).
export const dynamic = "force-static";
export const GET = () => Response.json([]);
