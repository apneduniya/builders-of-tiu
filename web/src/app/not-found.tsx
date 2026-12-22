import type { Metadata } from "next";
import Link from "next/link";
import { EmptyYear } from "@/components/pixel/empty-year";
import { DidYouMean } from "@/features/search/did-you-mean";
import { FindStudentButton } from "@/features/search/find-button";
import "./not-found.css";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false },
};

export default function NotFound() {
  return (
    <section className="px-lost">
      <EmptyYear />
      <div className="px-wrap">
        <h1>Nothing shipped here.</h1>
        <p className="px-lede">This page doesn’t exist, or it has moved.</p>
        <DidYouMean />
        <div className="px-lost-go">
          <Link href="/" className="px-btn dark">
            Back to the board
          </Link>
          <FindStudentButton />
        </div>
      </div>
    </section>
  );
}
