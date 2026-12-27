/** Names the code a page runs: one name per deploy (scripts/worker-build.sh), the same in the browser and on the server.
 *  Empty where nothing is deployed: tests and development. */
export const CODE = process.env.NEXT_PUBLIC_CODE ?? "";
