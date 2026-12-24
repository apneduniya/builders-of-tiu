"use client";

import Link from "next/link";
import { Avatar } from "@/components/site/avatar";
import { useNewPeople } from "@/hooks/use-people";
import { bq1, displayName } from "@/lib/format";
import { withNew } from "@/lib/new-people";
import type { Row } from "@/lib/types";

/** The top three on their plinths. `fresh`: someone who joined since this build may stand there too. */
export function Podium({
  top,
  label,
  fresh,
}: {
  top: Row[];
  label: string;
  fresh: boolean;
}) {
  const news = useNewPeople();
  const three = (fresh && news ? withNew(top, news) : top).slice(0, 3);
  return (
    <ol className="px-figs" aria-label={label}>
      {three.map((r, i) => (
        <li key={r.id} data-place={i + 1}>
          <Link prefetch={false} href={`/u/${r.id}`}>
            <Avatar
              id={r.id}
              name={r.name}
              has={r.avatar}
              src={r.photo}
              size={72}
              className="px-pav"
              priority
            />
            <span className="plq">
              <span className="nm">{displayName(r.name)}</span>
              <span className="bq">
                <span className="px-sr">rank {r.rank}, </span>
                {/* the unit shows on phones, where the board's "BQ" heading is below the fold */}
                <span className="u">BQ </span>
                {bq1(r.bq)}
              </span>
            </span>
          </Link>
          <span className="blk" aria-hidden>
            {i + 1}
          </span>
        </li>
      ))}
    </ol>
  );
}
