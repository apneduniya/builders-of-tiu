import Link from "next/link";
import { LevelEmblem } from "@/components/pixel/emblem";
import { PixelSprite, type SpriteName } from "@/components/pixel/sprite";
import { Avatar } from "@/components/site/avatar";
import { NameMarks } from "@/components/site/name-marks";
import { type RowIcon, SpriteIcon } from "@/components/site/sprite";
import { asset } from "@/lib/base";
import type { FeedItem } from "@/lib/feed";
import { LEVEL_NAME } from "@/lib/levels";
import { feedKey } from "@/lib/seen";
import type { Level } from "@/lib/types";
import "./activity.css";
import { ShareEvent } from "./share-event";

/** "21 Dec" for a YYYY-MM-DD day. Dates, never "2h ago": a page is kept until its data changes, so that would go wrong. */
export function shortDay(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

/** What a link is: the site's own favicon, a colour brand mark (as on board rows), or a mono pixel glyph. */
type Mark = { favicon: string } | { brand: RowIcon } | { pixel: SpriteName };

/**
 * A link to the work, after thatsmeadarsh.com's links: what it is in front (the site's own favicon, or a pixel mark
 * for GitHub and PRs), the label underlined, an arrow for "opens elsewhere". New tab, no referrer, nofollow.
 */
function WorkLink({
  href,
  mark,
  children,
}: {
  href: string;
  mark: Mark;
  children: React.ReactNode;
}) {
  return (
    <a
      href={href}
      className="px-fd-ln"
      target="_blank"
      rel="noopener noreferrer nofollow"
    >
      <span className="px-fd-mk" aria-hidden>
        {"favicon" in mark ? (
          // biome-ignore lint/performance/noImgElement: static export, a mirrored 32px PNG
          <img
            src={asset(`/favicons/${mark.favicon}`)}
            alt=""
            width={16}
            height={16}
          />
        ) : "brand" in mark ? (
          <SpriteIcon name={mark.brand} size={12} />
        ) : (
          <PixelSprite name={mark.pixel} size={12} />
        )}
      </span>
      <span className="px-fd-lt">{children}</span>
      <PixelSprite name="external" size={12} className="px-fd-ext" />
      <span className="px-sr"> (opens in a new tab)</span>
    </a>
  );
}

/** "Pull request #42" when a PR has no usable title. */
const prNumber = (url: string | null) => url?.match(/\/pull\/(\d+)/)?.[1];

/** The links under a row: the live site and the code for projects, the PR (or the repo) for merged PRs. */
export function Links({ e, first }: { e: FeedItem; first?: boolean }) {
  if (e.kind === "claimed" || e.kind === "level") return null;
  if (e.kind === "leetcode")
    return e.url ? (
      <div className="px-fd-links">
        <WorkLink href={e.url} mark={{ brand: "leetcode" }}>
          LeetCode profile
        </WorkLink>
      </div>
    ) : null;
  const links: React.ReactNode[] = [];
  if (e.kind === "pr") {
    const n = e.count === 1 ? prNumber(e.url) : undefined;
    if (e.url && n)
      links.push(
        <WorkLink key="pr" href={e.url} mark={{ pixel: "pr" }}>
          {e.text ?? `Pull request #${n}`}
        </WorkLink>,
      );
    else if (e.url)
      links.push(
        <WorkLink
          key="repo"
          href={`${e.url}/pulls?q=is%3Apr+is%3Amerged`}
          mark={{ brand: "github" }}
        >
          Merged PRs on GitHub
        </WorkLink>,
      );
  } else {
    const site = e.kind === "shipped" && e.live ? host(e.live) : null;
    if (e.live && site)
      links.push(
        <WorkLink
          key="live"
          href={e.live}
          mark={e.icon ? { favicon: e.icon } : { brand: "globe" }}
        >
          {site}
        </WorkLink>,
      );
    if (e.url)
      links.push(
        <WorkLink key="code" href={e.url} mark={{ brand: "github" }}>
          Code
        </WorkLink>,
      );
  }
  // the side card shows the one link that matters most; /activity shows them all
  const shown = first ? links.slice(0, 1) : links;
  return shown.length ? <div className="px-fd-links">{shown}</div> : null;
}

/** "friend-nu-plum.vercel.app" for a live link: where it runs, without the scheme. */
const host = (url: string) => {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return null;
  }
};

const repoName = (repo: string | null) => repo?.split("/")[1] ?? "";

/** What they did, as plain text without the name ("got a PR merged into acme/docs"). */
export function what(e: FeedItem) {
  return e.kind === "pr"
    ? `${e.count > 1 ? `got ${e.count} PRs` : "got a PR"} merged into ${e.repo}`
    : e.kind === "claimed"
      ? "claimed their profile"
      : e.kind === "level"
        ? `reached ${LEVEL_NAME[e.level as Level] ?? e.level} on ${e.board === "leetcode" ? "LeetCode" : "GitHub"}`
        : e.kind === "leetcode"
          ? milestone(e)
          : e.kind === "stars"
            ? `reached ${e.value} stars on ${repoName(e.repo)}`
            : `${e.kind} ${repoName(e.repo)}`;
}

/** The row as plain text: the tooltip for the side card, and the share text. */
export function sentence(e: FeedItem, withText = true) {
  return [`${e.name} ${what(e)}`, withText ? e.text : null]
    .filter(Boolean)
    .join(". ");
}

/** "Passed 250 problems on LeetCode" and friends, as plain text. */
function milestone(e: FeedItem) {
  const n = (e.value ?? 0).toLocaleString("en-IN");
  return e.metric === "hard"
    ? "solved a first hard problem on LeetCode"
    : e.metric === "rating"
      ? `reached a ${n} contest rating on LeetCode`
      : `passed ${n} problems on LeetCode`;
}

/** The project's name, which leads to its page here when it has one. */
function Project({ e }: { e: FeedItem }) {
  const name = repoName(e.repo);
  return e.page ? (
    <Link prefetch={false} href={e.page} className="px-fd-obj">
      {name}
    </Link>
  ) : (
    <b className="px-fd-obj">{name}</b>
  );
}

/** What they did, on its own line under the name (Layers-style title and subtitle), so it gets the full width. */
export function Action({ e }: { e: FeedItem }) {
  switch (e.kind) {
    case "pr":
      return (
        <>
          {e.count > 1
            ? `Got ${e.count} PRs merged into `
            : "Got a PR merged into "}
          <b className="px-fd-obj">{e.repo}</b>
        </>
      );
    case "shipped":
    case "started":
      return (
        <>
          {e.kind === "shipped" ? "Shipped " : "Started "}
          <Project e={e} />
        </>
      );
    case "level":
      return (
        <>
          {"Reached "}
          <b className="px-fd-obj px-fd-lv">
            <LevelEmblem level={e.level as Level} />
            {LEVEL_NAME[e.level as Level] ?? e.level}
          </b>
          {` on ${e.board === "leetcode" ? "LeetCode" : "GitHub"}`}
        </>
      );
    case "leetcode": {
      const n = (
        <b className="px-fd-obj">{(e.value ?? 0).toLocaleString("en-IN")}</b>
      );
      if (e.metric === "hard")
        return (
          <>
            Solved a first <b className="px-fd-obj">hard</b> problem on LeetCode
          </>
        );
      if (e.metric === "rating")
        return <>Reached a {n} contest rating on LeetCode</>;
      return <>Passed {n} problems on LeetCode</>;
    }
    case "stars":
      return (
        <>
          {"Reached "}
          <b className="px-fd-obj">{e.value}</b>
          {" stars on "}
          <Project e={e} />
        </>
      );
    case "claimed":
      return <>Claimed their profile</>;
  }
}

/**
 * One event: photo beside the name (with the date on the same line in the side card) and what they did, then on
 * /activity the project description, then the links to the work.
 */
export function FeedRow({
  e,
  date = true,
  fresh,
}: {
  e: FeedItem;
  date?: boolean;
  /** new to this browser; rows in the page's HTML are marked by lib/seen.ts */
  fresh?: boolean;
}) {
  // a PR's title is its link label, so it isn't repeated as a description
  const text = e.kind === "pr" ? null : e.text;
  return (
    <li
      className="px-fd-row"
      data-kind={e.kind}
      data-key={date ? undefined : feedKey(e)}
      data-new={fresh ? "" : undefined}
      title={date ? sentence(e) : undefined}
      // /activity marks new rows (data-new) before hydration
      suppressHydrationWarning
    >
      <Link
        prefetch={false}
        href={`/u/${e.person}`}
        className="px-fd-av"
        tabIndex={-1}
        aria-hidden
      >
        <Avatar
          id={e.person}
          name={e.name}
          has={e.avatar}
          size={36}
          className="px-av"
        />
      </Link>
      <div>
        {/* divs, not p: the site underlines links in paragraphs (prose); these rows style their own links */}
        <div className="px-fd-top">
          {/* the claimed tick and the level's emblem ride after the name; the emblem plays on hover of the name */}
          <Link prefetch={false} href={`/u/${e.person}`} className="px-fd-who">
            <span className="px-fd-nm">{e.name}</span>
            <NameMarks claimed={e.claimed} level={e.personLevel} />
          </Link>
          {/* shown only on rows new to this browser (lib/seen.ts) */}
          {!date && <span className="px-news">New</span>}
          {date ? (
            <time className="px-fd-date" dateTime={e.date}>
              {shortDay(e.date)}
            </time>
          ) : (
            <ShareEvent person={e.person} id={e.id} text={sentence(e, false)} />
          )}
        </div>
        <div className="px-fd-line">
          <Action e={e} />
        </div>
        {!date && text && <div className="px-fd-text">{text}</div>}
        <Links e={e} first={date} />
      </div>
    </li>
  );
}
