import Link from "next/link";
import { Github, GraduationCap } from "reicon-react";
import { LeetCodeIcon } from "@/components/site/brand-icons";
import type { BoardId } from "@/lib/types";
import { cn } from "@/lib/utils";

const TABS: {
  id: BoardId;
  href: "/" | "/leetcode" | "/graduates";
  label: string;
}[] = [
  { id: "github", href: "/", label: "GitHub" },
  { id: "leetcode", href: "/leetcode", label: "LeetCode" },
  { id: "graduates", href: "/graduates", label: "Graduates" },
];

/** Each board is its own page, so the tabs are plain links; the raised pill marks the page you are on. */
export function BoardTabs({
  active,
  counts,
}: {
  active: BoardId;
  counts: Record<BoardId, number>;
}) {
  return (
    <nav
      aria-label="Boards"
      className="inline-flex self-start rounded-xl border border-border bg-muted p-1"
    >
      {TABS.map((t) => {
        const on = t.id === active;
        return (
          <Link
            key={t.id}
            href={t.href}
            aria-current={on ? "page" : undefined}
            className={cn(
              "flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm transition-colors sm:gap-2 sm:px-3.5",
              on
                ? "bg-card font-medium text-foreground shadow-[0_1px_2px_rgba(0,0,0,0.06),0_0_0_1px_var(--border)]"
                : "text-muted-foreground hover:bg-card/60 hover:text-foreground",
            )}
          >
            {t.id === "github" && (
              <Github
                size={16}
                weight={on ? "Filled" : "Outline"}
                aria-hidden
              />
            )}
            {t.id === "leetcode" && <LeetCodeIcon size={14} />}
            {t.id === "graduates" && (
              <GraduationCap
                size={16}
                weight={on ? "Filled" : "Outline"}
                aria-hidden
              />
            )}
            {t.id === "graduates" ? (
              <>
                <span aria-hidden className="sm:hidden">
                  Grads
                </span>
                <span className="sr-only sm:not-sr-only">Graduates</span>
              </>
            ) : (
              <span>{t.label}</span>
            )}
            <span className="hidden font-mono text-xs text-muted-foreground tabular-nums sm:inline">
              {counts[t.id]}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
