// Hand overrides from data/private/manual.yaml (and claims, which become the same overrides).
export type Manual = {
  confirm_tiu?: string[]; // keys (github login or lc:username) confirmed as TIU by Adarsh
  reject_tiu?: string[];
  leetcode?: Record<string, string>; // github login -> leetcode username, confirmed
  year?: Record<string, string>;
  dept?: Record<string, string>;
  status?: Record<string, "student" | "graduate">; // overrides detection
  class_of?: Record<string, number>;
};
