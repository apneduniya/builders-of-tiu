import Link from "next/link";
import { PixelSprite, type SpriteName } from "@/components/pixel/sprite";
import type { BoardId } from "@/lib/types";

const TABS: {
  id: BoardId;
  href: "/" | "/leetcode" | "/graduates";
  label: string;
  sprite: SpriteName;
}[] = [
  { id: "github", href: "/", label: "github", sprite: "code" },
  { id: "leetcode", href: "/leetcode", label: "leetcode", sprite: "star" },
  { id: "graduates", href: "/graduates", label: "graduates", sprite: "leaf" },
];

/** Each board is its own page, so the tabs are plain links; the white pill marks the page you are on. */
export function BoardTabs({
  active,
  counts,
}: {
  active: BoardId;
  counts: Record<BoardId, number>;
}) {
  return (
    <nav aria-label="boards" className="px-tabs">
      {TABS.map((t) => (
        <Link
          key={t.id}
          href={t.href}
          className={t.id === active ? "on" : undefined}
          aria-current={t.id === active ? "page" : undefined}
        >
          <PixelSprite name={t.sprite} />
          {t.label}
          <small>{counts[t.id]}</small>
        </Link>
      ))}
    </nav>
  );
}
