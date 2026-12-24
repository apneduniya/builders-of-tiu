"use client";

import { useQuery } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { PartIcon } from "@/components/pixel/part-icon";
import { PixelSprite } from "@/components/pixel/sprite";
import { Avatar } from "@/components/site/avatar";
import { ClaimedTick } from "@/features/claim/claimed-tick";
import { Glance } from "@/features/profile/glance";
import { useSessionId } from "@/hooks/use-session";
import { displayName } from "@/lib/format";
import { meQuery } from "@/lib/query";
import { useInstant } from "./instant";
import "./just-joined.css";

/**
 * Your profile in the minutes between joining and the next publish. The site is files, so your page doesn't exist yet and
 * the address leads to the 404, which gives its place to this when the address is yours.
 */
export function JustJoined() {
  const me = useSessionId();
  const path = usePathname() ?? "";
  const mine = !!me && path.match(/\/u\/([^/]+)\/?$/)?.[1] === me;
  const { data, isPending } = useQuery({ ...meQuery, enabled: mine });
  const { instant, waiting } = useInstant(mine);
  const show = mine && (isPending || waiting || !!instant);
  useEffect(() => {
    document.documentElement.toggleAttribute("data-mine", show);
    return () => document.documentElement.removeAttribute("data-mine");
  }, [show]);

  if (!instant)
    return (
      <section className="px-wrap px-phead px-jj">
        <output className="px-jj-wait">
          <PixelSprite name="chart" size={18} />
          Working out your score from your GitHub work
        </output>
      </section>
    );
  return (
    <section className="px-wrap px-phead px-jj">
      <div className="px-idrow">
        <Avatar
          id={me!}
          name={instant.name}
          has={!!instant.photo}
          src={instant.photo}
          size={112}
          fluid
          priority
          className="px-face"
        />
        <div className="px-idname min-w-0">
          <h1>
            {displayName(instant.name)}
            <span className="claimed">
              <ClaimedTick size={32} />
            </span>
          </h1>
          <p className="px-sub">
            @{data?.login}
            {data?.number ? ` · builder no. ${data.number}` : ""}
          </p>
        </div>
        <div className="px-acts">
          {/* a full load on purpose, like every link while the page isn't published */}
          <a href="/me/" className="px-btn dark">
            Manage profile
          </a>
        </div>
      </div>
      <Glance
        p={{
          gh: { level: instant.level, bq: instant.bq, rank: instant.rank },
          lc: null,
        }}
        of={instant.of}
        board="github"
      />
      <section className="px-sec" aria-labelledby="jj-points">
        <div className="px-sechead">
          <h2 id="jj-points">Where the points come from</h2>
        </div>
        <ul className="px-jj-parts">
          {instant.parts.map((p) => (
            <li key={p.key}>
              <PartIcon part={p.key} size={18} />
              <span>{p.label}</span>
              <i aria-hidden>
                <b style={{ width: `${(p.points / p.max) * 100}%` }} />
              </i>
              <span className="n">
                {p.points}
                <small> of {p.max}</small>
              </span>
            </li>
          ))}
        </ul>
        <p className="px-meta">
          Your projects and activity join this page within the hour, when
          everyone else sees you on the board too.
        </p>
      </section>
    </section>
  );
}
