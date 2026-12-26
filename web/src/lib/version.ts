import "server-only";
import { release } from "./release";

/** Names the release a page was drawn from: every page of one release carries the same value. */
export const version = async () => (await release()).version;
