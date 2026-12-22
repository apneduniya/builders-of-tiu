import type { Metadata } from "next";
import Link from "next/link";
import { EmptyYear } from "@/components/pixel/empty-year";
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
        <p className="px-lede">
          This page doesn’t exist, or it has moved. If you were looking for a
          student, search for them by name.
        </p>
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
