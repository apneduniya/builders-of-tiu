import type { IndexPerson } from "./claim-index";

/** Whether the LeetCode board is known not to have someone. It can have them without their linking anything here, by a link
 *  on their GitHub profile. Undefined: not known yet. Null: they joined so lately that no list has them. */
export const notOnLeetCode = (
  listed: Pick<IndexPerson, "leetcode"> | null | undefined,
): boolean => listed !== undefined && !listed?.leetcode;
