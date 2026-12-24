/** Runs before first paint on the 404: a profile's address may belong to someone who joined minutes ago, so "nothing here"
 *  waits until we know (just-joined.tsx). */
export const PROFILE_EARLY = `/\\/u\\/[^/]+\\/?$/.test(location.pathname)&&document.documentElement.setAttribute("data-profile","")`;
