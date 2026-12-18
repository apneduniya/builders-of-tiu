import Link from "next/link";
import { CLAIMS } from "@/lib/claims";
import { snapshot } from "@/lib/data";

export function SiteFooter() {
  const s = snapshot();
  const updated = new Date(s.generatedAt).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
  return (
    <footer className="mt-24 border-t border-border">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-3 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>
          Public GitHub and LeetCode data, updated {updated} IST.{" "}
          <Link
            href="/method"
            className="underline decoration-line-2 underline-offset-4 hover:text-foreground"
          >
            Scoring v{s.scoringVersion}
          </Link>{" "}
          is open.
        </p>
        <p className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {CLAIMS && (
            <Link
              href="/me"
              className="underline decoration-line-2 underline-offset-4 hover:text-foreground"
            >
              Manage your profile
            </Link>
          )}
          <span>
            Built by{" "}
            <a
              href="https://github.com/apneduniya"
              className="font-medium text-foreground underline decoration-line-2 underline-offset-4 hover:decoration-foreground"
            >
              Adarsh Gupta
            </a>
          </span>
        </p>
      </div>
    </footer>
  );
}
