import type { PART_ANIM } from "@/components/pixel/anim-parts";
import type { ProjectKind } from "@/lib/project-pages";

/** A thing you know each one by (design/emblems/parts.py). "All" is no kind, so it has none. */
export const KIND_PART: Record<ProjectKind, keyof typeof PART_ANIM> = {
  tools: "wrench",
  health: "heart",
  money: "coin",
  daily: "house",
  public: "civic",
  study: "book", // the cap is ink, and is lost on the chosen switch
  fun: "pad",
};
