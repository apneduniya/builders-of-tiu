import Link from "next/link";
import { PixelSprite, type SpriteName } from "@/components/pixel/sprite";
import type { BoardId } from "@/lib/types";

const TABS: {
  id: BoardId;
  href: "/" | "/leetcode" | "/graduates";
  label: string;
  sprite: SpriteName;
}[] = [
  { id: "github", href: "/", label: "GitHub", sprite: "github" },
  { id: "leetcode", href: "/leetcode", label: "LeetCode", sprite: "leetcode" },
  { id: "graduates", href: "/graduates", label: "Graduates", sprite: "users" },
];

/** Each board is its own page, so the tabs are plain links; an underline marks the page you are on. */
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
          <PixelSprite name={t.sprite} size={18} />
          {t.label}
          <small>{counts[t.id]}</small>
        </Link>
      ))}
    </nav>
  );
}
