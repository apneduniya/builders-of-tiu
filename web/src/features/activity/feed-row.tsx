import Link from "next/link";
import { Avatar } from "@/components/site/avatar";
import type { FeedItem } from "@/lib/feed";
import "./activity.css";

/** "21 Dec" for a YYYY-MM-DD day. The feed is built once a day, so dates, never "2h ago". */
export function shortDay(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

/** The work itself, on GitHub or the live site: new tab, no referrer, nofollow (we don't vouch for the link). */
function Out({
  href,
  children,
}: {
  href: string | null;
  children: React.ReactNode;
}) {
  if (!href) return <span className="px-fd-obj">{children}</span>;
  return (
    <a
      href={href}
      className="px-fd-obj"
      target="_blank"
      rel="noopener noreferrer nofollow"
    >
      {children}
      <span className="px-sr"> (opens in a new tab)</span>
    </a>
  );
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

/** The row as plain text: the tooltip for the side card, where line one is cut to fit. */
function sentence(e: FeedItem) {
  const what =
    e.kind === "pr"
      ? `${e.count > 1 ? `got ${e.count} PRs` : "got a PR"} merged into ${e.repo}`
      : e.kind === "claimed"
        ? "claimed their profile"
        : `${e.kind} ${repoName(e.repo)}`;
  return [`${e.name} ${what}`, e.text].filter(Boolean).join(". ");
}

/** The sentence after the name, with the one thing it points at as a link. */
function Action({ e }: { e: FeedItem }) {
  switch (e.kind) {
    case "pr":
      return (
        <>
          {e.count > 1
            ? `got ${e.count} PRs merged into `
            : "got a PR merged into "}
          <Out href={e.url}>{e.repo}</Out>
        </>
      );
    case "shipped":
      return (
        <>
          {"shipped "}
          <Out href={e.live ?? e.url}>{repoName(e.repo)}</Out>
        </>
      );
    case "started":
      return (
        <>
          {"started "}
          <Out href={e.url}>{repoName(e.repo)}</Out>
        </>
      );
    case "claimed":
      return <>claimed their profile</>;
  }
}

/**
 * One event: photo, name (to the profile), what they did (to the work), the date, and the PR title or project
 * description as a quiet second line. Same row in the side card and on /activity.
 */
export function FeedRow({ e, date = true }: { e: FeedItem; date?: boolean }) {
  const live = e.kind === "shipped" && e.live ? host(e.live) : null;
  return (
    <li
      className="px-fd-row"
      data-kind={e.kind}
      title={date ? sentence(e) : undefined}
    >
      <Link
        href={`/u/${e.person}`}
        className="px-fd-av"
        tabIndex={-1}
        aria-hidden
      >
        <Avatar
          id={e.person}
          name={e.name}
          has={e.avatar}
          size={28}
          className="px-av"
        />
      </Link>
      <div className="px-fd-body">
        {/* divs, not p: the site underlines links in paragraphs (prose), and these rows are made of links */}
        <div className="px-fd-line">
          <Link href={`/u/${e.person}`} className="px-fd-who">
            {e.name}
          </Link>{" "}
          <Action e={e} />
        </div>
        {(e.text || live) && (
          <div className="px-fd-text">
            {/* the host first, so the clamp cuts the description, never where it runs */}
            {live}
            {live && e.text && " · "}
            {e.text}
          </div>
        )}
      </div>
      {date && (
        <time className="px-fd-date" dateTime={e.date}>
          {shortDay(e.date)}
        </time>
      )}
    </li>
  );
}
