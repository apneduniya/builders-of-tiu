import Link from "next/link";
import { PixelMark } from "@/components/pixel/mark";
import { PixelSprite } from "@/components/pixel/sprite";
import { SlideThumb } from "@/components/site/slide-thumb";
import type { BoardId } from "@/lib/types";
import type { Show } from "./board";

const TABS: {
  id: BoardId;
  href: "/" | "/leetcode";
  label: string;
  sprite: "github" | "leetcode" | "users";
}[] = [
  { id: "github", href: "/", label: "GitHub", sprite: "github" },
  { id: "leetcode", href: "/leetcode", label: "LeetCode", sprite: "leetcode" },
];

/** Each board is its own page, so the tabs are plain links; a white thumb marks the page you are on. The counts are of
 *  whoever `show` lists, and the links keep that choice, so a tab's number is the number you land on. */
export function BoardTabs({
  active,
  show,
  counts,
}: {
  active: BoardId;
  show: Show;
  counts: Record<BoardId, Record<Show, number>>;
}) {
  return (
    <nav aria-label="Boards" className="px-tabs">
      {TABS.map((t) => (
        <Link
          key={t.id}
          href={
            // a board with nobody resting has no switch, so there is no choice to keep
            show === "everyone" && counts[t.id].everyone > counts[t.id].active
              ? `${t.href}?show=everyone`
              : t.href
          }
          className={t.id === active ? "on" : undefined}
          aria-current={t.id === active ? "page" : undefined}
        >
          {t.sprite === "users" ? (
            <PixelSprite name="users" size={18} animate />
          ) : (
            <PixelMark name={t.sprite} size={18} />
          )}
          {t.label}
          <small>{counts[t.id][show]}</small>
        </Link>
      ))}
      <SlideThumb group="boards" active={active} />
    </nav>
  );
}
