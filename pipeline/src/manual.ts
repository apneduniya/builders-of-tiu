// Hand overrides from data/private/manual.yaml (and claims, which become the same overrides).
export type Manual = {
  confirm_tiu?: string[]; // keys (github login or lc:username) confirmed as TIU by Adarsh
  reject_tiu?: string[]; // always wins, also over someone who joined by connecting GitHub
  joined?: string[]; // GitHub node ids of people who joined on the site and said they study at TIU (claims.ts)
  leetcode?: Record<string, string>; // github login -> leetcode username, confirmed
  year?: Record<string, string>;
  dept?: Record<string, string>;
  class_of?: Record<string, number>;
  pins?: Record<string, string[]>; // repo names the owner picked for their profile, in order (claims.ts)
};
