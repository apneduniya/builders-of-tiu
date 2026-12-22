// Inlined at the end of the hero (river-bundle.ts), so the scene starts as soon as the hero is laid out, long before
// React arrives. If anything goes wrong the page keeps its CSS sky, and river-sky.tsx tries again.
import { bootRiver, type RiverHost } from "./river-boot";

declare const RIVER_SRC: string;
const host = document.currentScript?.parentElement as RiverHost | null;
try {
  if (host) host.__river = bootRiver(host, RIVER_SRC);
} catch {}
