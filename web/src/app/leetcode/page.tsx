import type { Metadata } from "next";
import { BoardPage } from "@/features/board/board-page";

export const metadata: Metadata = {
  title: "Techno India University LeetCode leaderboard",
  description:
    "Techno India University (TIU) students ranked on LeetCode: problems solved by difficulty, contest rating and recent practice.",
};

export default function LeetCode() {
  return <BoardPage board="leetcode" />;
}
