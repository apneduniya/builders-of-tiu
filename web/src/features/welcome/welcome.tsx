"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { RiverSky } from "@/components/pixel/river-sky";
import { skyHour } from "@/components/pixel/sky-hour";
import { darknessAt } from "@/components/pixel/sky-model";
import { PixelSprite } from "@/components/pixel/sprite";
import { Avatar } from "@/components/site/avatar";
import { slideWall } from "@/components/site/wall-slide";
import { ClaimedTick } from "@/features/claim/claimed-tick";
import type { Me } from "@/features/claim/client";
import { CONNECT } from "@/features/claim/connect";
import { BadgeToCopy } from "@/features/profile/readme-badge";
import { ShareButton } from "@/features/profile/share-button";
import { badgeLine, badgeSnippet } from "@/lib/badge";
import type { IndexPerson } from "@/lib/claim-index";
import { displayName } from "@/lib/format";
import { meQuery, personQuery } from "@/lib/query";
import { Cat } from "./cat";
import { confetti } from "./confetti";
import { useInstant } from "./instant";
import "./welcome.css";

/** how long the photo falls (welcome.css, px-wl-drop) */
const FALL = 460;
/** the longest anyone waits for the river before the photo goes up anyway */
const PATIENCE = 2500;

/**
 * Straight after someone makes a profile theirs: the board's own river, and they are the one on the podium. Their photo
 * lands on the brick, their builder number is cut into it, and the cat is beside them.
 */
export function Welcome({ scene, site }: { scene: string; site: string }) {
  const { data: me, isPending, refetch } = useQuery(meQuery);
  // the header asks for this too (account.tsx), so it is one request for both
  const listed = useQuery({
    ...personQuery(me?.personId ?? ""),
    enabled: !!me,
  });
  // the plain sky holds the place, so the scene arrives over it without a white flash
  if (isPending || (me && listed.isPending))
    return (
      <section className="px-sky px-wl" data-ledge>
        <output className="px-sr">Getting your spot ready</output>
      </section>
    );
  if (!me)
    return (
      <section className="px-wrap px-wl-none">
        <h1>
          {me === null ? "Connect GitHub first" : "We couldn't load this"}
        </h1>
        <p>
          {me === null
            ? "This page is for people who have claimed their profile."
            : "Your profile is safe. Check your connection and try again."}
        </p>
        {me === null ? (
          <a href={CONNECT} className="px-btn dark">
            <PixelSprite name="github" size={18} />
            Connect GitHub
          </a>
        ) : (
          <button type="button" className="px-btn" onClick={() => refetch()}>
            Try again
          </button>
        )}
      </section>
    );
  return (
    <Honour
      me={me}
      person={listed.data}
      unread={listed.isError}
      scene={scene}
      site={site}
    />
  );
}

/** Something to take home: their README badge as it will look, and one press to copy it. */
function Badge({
  id,
  person: { boards, level = null, elsewhere },
  site,
}: {
  id: string;
  person: IndexPerson;
  site: string;
}) {
  const on = (rank: number | null | undefined) =>
    rank !== undefined && level ? { rank, level } : null;
  const line = badgeLine({
    gh: on(boards?.github),
    lc: on(boards?.leetcode),
    elsewhere,
  });
  return (
    <>
      <p className="px-wl-for">For your GitHub README</p>
      <BadgeToCopy
        page={`/u/${id}`}
        line={line}
        snippet={badgeSnippet(site, id, line, elsewhere)}
      />
    </>
  );
}

function Honour({
  me,
  person,
  unread,
  scene,
  site,
}: {
  me: Me;
  person?: IndexPerson | null;
  /** whether the board has them couldn't be read */
  unread: boolean;
  scene: string;
  /** the address the badge leads to */
  site: string;
}) {
  const sky = useRef<HTMLElement>(null);
  const photo = useRef<HTMLButtonElement>(null);
  // the photo falls once the river is there to land in
  const [falling, setFalling] = useState(false);
  const [landed, setLanded] = useState(false);
  const { instant, waiting } = useInstant(!person);
  const name =
    person || instant ? displayName((person ?? instant)!.name) : me.login;
  const burst = () => {
    const r = photo.current?.getBoundingClientRect();
    if (r) return confetti(r.left + r.width / 2, r.top + r.height / 2);
  };

  useEffect(() => {
    const el = sky.current;
    if (!el) return;
    const go = () => setFalling(true);
    const seen = new MutationObserver(() => {
      if ("drawn" in el.dataset) go();
    });
    seen.observe(el, { attributeFilter: ["data-drawn"] });
    const t = setTimeout(go, PATIENCE);
    return () => {
      seen.disconnect();
      clearTimeout(t);
    };
  }, []);
  // the footer's wall carries the picture on, so night falls on it too
  useEffect(() => {
    const t = setInterval(() => {
      const u = skyHour();
      if (u !== null) slideWall(null, darknessAt(u));
    }, 300);
    return () => {
      clearInterval(t);
      slideWall(null, 0);
    };
  }, []);
  // biome-ignore lint/correctness/useExhaustiveDependencies: once, when the photo lands
  useEffect(() => {
    if (!falling) return;
    let stop: (() => void) | undefined;
    const t = setTimeout(() => {
      setLanded(true);
      stop = burst();
    }, FALL);
    return () => {
      clearTimeout(t);
      stop?.();
    };
  }, [falling]);

  return (
    <section
      ref={sky}
      className="px-sky px-wl"
      data-ledge
      data-falling={falling || undefined}
    >
      <RiverSky src={scene} />
      <div className="px-wrap px-sky-in">
        <div className="px-sky-text">
          <h1>
            {me.number ? (
              <>
                You&apos;re builder <span>no. {me.number}</span>
              </>
            ) : (
              "It's official"
            )}
          </h1>
          <p className="px-lede">
            {person
              ? "Your place at TIU is official. The blue tick is on your name"
              : "You're on the board at TIU. The blue tick is on your name"}
            {me.number ? ", and this number is yours for good." : "."}
          </p>
          {!person && (instant || waiting || !unread) && (
            <output className="px-wl-place">
              {instant ? (
                instant.rank ? (
                  <>
                    You&apos;re <b>#{instant.rank}</b> of {instant.of} on
                    GitHub, with a BQ of <b>{instant.bq.toFixed(1)}</b>.
                  </>
                ) : (
                  <>
                    Your BQ is <b>{instant.bq.toFixed(1)}</b>. A rank takes
                    activity on GitHub in 3 of the last 12 weeks.
                  </>
                )
              ) : waiting ? (
                "Working out your score and rank…"
              ) : (
                "Your page goes live in a few minutes."
              )}
            </output>
          )}
          <div className="px-wl-do">
            {person ? (
              <Link href={`/u/${me.personId}`} className="px-btn dark">
                See my profile
              </Link>
            ) : instant ? (
              // a full load: the page isn't a file yet (just-joined.tsx)
              <a href={`/u/${me.personId}/`} className="px-btn dark">
                See my profile
              </a>
            ) : (
              <Link href="/me" className="px-btn dark">
                Set up my profile
              </Link>
            )}
            <ShareButton
              title="Builders of TIU"
              text={
                me.number
                  ? `I'm builder no. ${me.number} on Builders of TIU`
                  : "I'm on Builders of TIU"
              }
              path={person ? `/u/${me.personId}/` : "/"}
            />
          </div>
          {/* its picture is drawn from the board, so someone who just joined has none yet; it is on their profile */}
          {person && <Badge id={me.personId} person={person} site={site} />}
        </div>
        <div className="px-figs">
          <div className="top">
            <div className="who">
              <button
                ref={photo}
                type="button"
                className="px-wl-photo"
                aria-label="Throw the confetti again"
                onClick={burst}
              >
                <Avatar
                  id={me.personId}
                  name={name}
                  has={!!person?.avatar || !!instant?.photo}
                  src={instant?.photo}
                  size={148}
                  className="px-pav"
                  fluid
                  priority
                />
                <span className="tick">
                  <ClaimedTick size={48} />
                </span>
              </button>
              <p className="plq">
                <span className="nm">{name}</span>
              </p>
            </div>
            <Cat landed={landed} />
          </div>
          {/* only holds its size: the river draws the brick, and the number cut into it (podium-art.ts) */}
          <div
            className="blk"
            data-mark={me.number ? String(me.number) : undefined}
            aria-hidden
          />
        </div>
      </div>
    </section>
  );
}
