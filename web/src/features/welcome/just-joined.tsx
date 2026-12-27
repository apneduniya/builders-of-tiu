"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { PartIcon } from "@/components/pixel/part-icon";
import { PixelSprite } from "@/components/pixel/sprite";
import { Avatar } from "@/components/site/avatar";
import { ClaimedTick } from "@/features/claim/claimed-tick";
import { Glance } from "@/features/profile/glance";
import { useNewPeople } from "@/hooks/use-people";
import { useSessionId } from "@/hooks/use-session";
import { displayName } from "@/lib/format";
import type { NewPerson } from "@/lib/new-people";
import { meQuery } from "@/lib/query";
import { useInstant } from "./instant";
import { usePublished } from "./published";
import "./just-joined.css";

/**
 * Someone's profile between joining and the next release. Their page doesn't exist yet and the address leads to the 404,
 * which gives its place to this when the address is theirs. Once the page is there, it takes over by itself.
 */
export function JustJoined() {
  const me = useSessionId();
  // the 404 is one file for every address, so the address is read in the browser
  const [id, setId] = useState<string | null>(null);
  useEffect(
    () => setId(location.pathname.match(/\/u\/([^/]+)\/?$/)?.[1] ?? null),
    [],
  );
  const news = useNewPeople();
  const mine = !!me && id === me;
  const { data: own, isPending } = useQuery({ ...meQuery, enabled: mine });
  const work = useInstant(mine);
  const listed = id ? news?.find((n) => n.id === id) : undefined;
  // a release takes them off that list: they stay on screen until their page takes over
  const [last, setLast] = useState<NewPerson>();
  if (listed && listed !== last) setLast(listed);
  const other = listed ?? last;
  const instant = work.instant ?? other;
  const login = other?.login ?? own?.login;
  const number = other?.number ?? own?.number;
  // undecided until the browser has read the address and the list has come
  const show =
    !!instant || work.waiting || (mine && isPending) || (!!id && !news);
  const known = id !== null;
  useEffect(() => {
    if (known) document.documentElement.toggleAttribute("data-profile", show);
    return () => document.documentElement.removeAttribute("data-profile");
  }, [known, show]);
  // their own address always: what was worked out may be cleared before this tab has seen it (pipeline/src/instant.ts)
  usePublished(!!instant || work.waiting || mine);
  // the 404's own title is right only once we know nobody is here
  const title = instant
    ? `${displayName(instant.name)} · Builders of TIU`
    : show
      ? "Builders of TIU"
      : "Page not found · Builders of TIU";
  useEffect(() => {
    if (known) document.title = title;
  }, [known, title]);

  if (!instant)
    return (
      <section className="px-wrap px-phead px-jj">
        <output className="px-jj-wait">
          <PixelSprite name="chart" size={18} />
          {mine ? "Working out your score from your GitHub work" : "Looking"}
        </output>
      </section>
    );
  return (
    <section className="px-wrap px-phead px-jj">
      <div className="px-idrow">
        <Avatar
          id={id!}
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
            @{login}
            {number ? ` · builder no. ${number}` : ""}
          </p>
        </div>
        <div className="px-acts">
          {mine ? (
            // full loads, like every link while the page isn't published
            <a href="/me/" className="px-btn dark">
              Manage profile
            </a>
          ) : (
            <a
              href={`https://github.com/${login}`}
              className="px-btn"
              target="_blank"
              rel="noopener noreferrer nofollow"
            >
              <PixelSprite name="github" size={18} />
              GitHub
            </a>
          )}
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
          Just joined. Projects and activity appear here by themselves in a
          minute or two.
        </p>
      </section>
    </section>
  );
}
