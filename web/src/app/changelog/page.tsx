import type { Metadata } from "next";
import { ChangelogEntry } from "@/features/changelog/entry";
import { ENTRIES } from "@/lib/changelog";

export const metadata: Metadata = {
  title: "Changelog",
  description: "What changed on Builders of TIU, newest first.",
};

// Everything here comes from docs/changelog/ at build, so only a deploy changes it.
export default function Changelog() {
  return (
    <>
      <section className="px-wrap px-hero solo">
        <div className="px-intro">
          <h1>Changelog</h1>
        </div>
      </section>
      <div className="px-wrap px-cl-list">
        {ENTRIES.map((e) => (
          <ChangelogEntry key={e.slug} e={e} />
        ))}
      </div>
    </>
  );
}
