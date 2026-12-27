import type { Tag } from "@pipeline/submitted";
import type { PART_ANIM } from "@/components/pixel/anim-parts";

/** A thing you know each one by (design/emblems/parts.py). "All" is no kind, so it has none. */
export const KIND_PART: Record<Tag["kind"], keyof typeof PART_ANIM> = {
  tools: "wrench",
  health: "heart",
  money: "coin",
  daily: "house",
  public: "civic",
  study: "book", // the cap is ink, and is lost on the chosen switch
  code: "terminal",
  ai: "robot",
  work: "briefcase",
  shop: "bag",
  sport: "ball",
  food: "bowl",
  travel: "pin",
  social: "bubble",
  nature: "leaf",
  safety: "shield",
  games: "pad",
  music: "note",
  fun: "palette",
  other: "tag",
};
