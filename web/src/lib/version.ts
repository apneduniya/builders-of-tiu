import "server-only";
import { snapshot } from "./data";
import { feedGeneratedAt } from "./feed";

/** Names the data a build was made from: every page of one build carries the same value, and a new publish a new one. */
export const version = () => `${snapshot().generatedAt}|${feedGeneratedAt()}`;
