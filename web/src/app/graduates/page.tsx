import type { Metadata } from "next";
import { BoardPage } from "@/features/board/board-page";

export const metadata: Metadata = {
  title: "Graduates",
  description:
    "TIU graduates who build, listed with their scores and never ranked against students.",
};

export default function Graduates() {
  return <BoardPage board="graduates" />;
}
