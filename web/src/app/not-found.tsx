import type { Metadata } from "next";
import Link from "next/link";
import { EmptyPodium } from "@/components/pixel/empty-podium";
import { FindStudentButton } from "@/features/search/find-button";
import "./not-found.css";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false },
};

export default function NotFound() {
  return (
    <section className="px-wrap px-404">
      <EmptyPodium />
      <h1>Nothing shipped here.</h1>
      <p className="px-lede">
        This page doesn’t exist, or it has moved. If you were looking for a
        student, search for them by name.
      </p>
      <div className="px-404-go">
        <Link href="/" className="px-btn dark">
          Back to the board
        </Link>
        <FindStudentButton />
      </div>
    </section>
  );
}
