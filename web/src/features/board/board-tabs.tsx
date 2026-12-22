import Link from "next/link";
import { PixelMark } from "@/components/pixel/mark";
import { PixelSprite } from "@/components/pixel/sprite";
import { SlideThumb } from "@/components/site/slide-thumb";
import type { BoardId } from "@/lib/types";

const TABS: {
  id: BoardId;
  href: "/" | "/leetcode";
  label: string;
  sprite: "github" | "leetcode" | "users";
}[] = [
  { id: "github", href: "/", label: "GitHub", sprite: "github" },
  { id: "leetcode", href: "/leetcode", label: "LeetCode", sprite: "leetcode" },
];

/** Each board is its own page, so the tabs are plain links; a white thumb marks the page you are on. */
export function BoardTabs({
  active,
  counts,
}: {
  active: BoardId;
  counts: Record<BoardId, number>;
}) {
  return (
    <nav aria-label="Boards" className="px-tabs">
      {TABS.map((t) => (
        <Link
          key={t.id}
          href={t.href}
          className={t.id === active ? "on" : undefined}
          aria-current={t.id === active ? "page" : undefined}
        >
          {t.sprite === "users" ? (
            <PixelSprite name="users" size={18} animate />
          ) : (
            <PixelMark name={t.sprite} size={18} />
          )}
          {t.label}
          <small>{counts[t.id]}</small>
        </Link>
      ))}
      <SlideThumb group="boards" active={active} />
    </nav>
  );
}
