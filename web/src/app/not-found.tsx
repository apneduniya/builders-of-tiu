import type { Metadata } from "next";
import Link from "next/link";
import { SleepingCat } from "@/components/pixel/sleeping-cat";
import { FindStudentButton } from "@/features/search/find-button";
import "./not-found.css";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false },
};

/** "404" drawn on the podium's 3×5 digit grid, in ink cells */
const DIGITS: Record<string, string[]> = {
  "4": ["101", "101", "111", "001", "001"],
  "0": ["111", "101", "101", "101", "111"],
};
const CODE = "404";

function Code() {
  const cells: [number, number][] = [];
  [...CODE].forEach((d, i) => {
    DIGITS[d].forEach((row, y) => {
      [...row].forEach((on, x) => {
        if (on === "1") cells.push([i * 4 + x, y]);
      });
    });
  });
  return (
    <svg
      className="px-404-code"
      viewBox={`0 0 ${CODE.length * 4 - 1} 5`}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {cells.map(([x, y]) => (
        <rect key={`${x}.${y}`} x={x} y={y} width="1" height="1" />
      ))}
    </svg>
  );
}

export default function NotFound() {
  return (
    <section className="px-wrap px-404">
      <div className="px-404-art">
        <Code />
        {/* the cat has fallen asleep on the 0 */}
        <SleepingCat />
      </div>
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
