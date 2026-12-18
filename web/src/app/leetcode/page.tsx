import type { Metadata } from "next";
import { BoardPage } from "@/features/board/board-page";

export const metadata: Metadata = {
  title: "LeetCode board",
  description:
    "TIU students ranked on LeetCode: problems solved by difficulty, contest rating and recent practice.",
};

export default function LeetCode() {
  return <BoardPage board="leetcode" />;
}
