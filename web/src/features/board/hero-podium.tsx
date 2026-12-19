import Link from "next/link";
import { PixelScene } from "@/components/pixel/scene";
import { Avatar } from "@/components/site/avatar";
import { bq1, displayName } from "@/lib/format";
import type { Row } from "@/lib/types";

/** The top three on stone steps by the river: the one drawn scene on the site. The markup is in rank order
 * (screen readers and Tab go 1, 2, 3); CSS stands them 2, 1, 3. */
export function HeroPodium({ top, label }: { top: Row[]; label: string }) {
  const stage = top.slice(0, 3);
  return (
    <section className="px-podium" aria-label={label}>
      <PixelScene scene="ghat" seed={11} width={300} height={170} />
      <p className="px-podium-t">{label}</p>
      <ol>
        {stage.map((r) => (
          <li key={r.id} data-place={r.rank}>
            <Link prefetch={false} href={`/u/${r.id}`}>
              <Avatar
                id={r.id}
                name={r.name}
                has={r.avatar}
                size={r.rank === 1 ? 64 : 52}
                className="px-pav"
                priority
              />
              <span className="nm">{displayName(r.name)}</span>
              <span className="bq">
                <span className="px-sr">BQ </span>
                {bq1(r.bq)}
              </span>
            </Link>
            <span className="blk" aria-hidden>
              {r.rank}
            </span>
            <span className="px-sr">rank {r.rank}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
