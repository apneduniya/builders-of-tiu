import Link from "next/link";
import { PixelMark } from "@/components/pixel/mark";
import { PixelSprite, type SpriteName } from "@/components/pixel/sprite";
import { SpriteIcon } from "@/components/site/sprite";
import { asset } from "@/lib/base";
import {
  day,
  dayMonth,
  days,
  place,
  shortMonth,
  team,
} from "@/lib/hackathon-text";
import type { Hackathon } from "@/lib/hackathons";
import type { Listed } from "@/lib/shared-pages";

/** One hackathon in a list: when, what and where, then what decides whether to go. Its name opens its own page. */
export function EventRow({ e, closed }: Listed) {
  const when = days(e);
  const size = team(e);
  return (
    <li className="px-hk">
      {e.starts ? (
        <time dateTime={e.starts} className="px-hk-day">
          <small>{shortMonth(e.starts)}</small>
          <b>{day(e.starts)}</b>
        </time>
      ) : (
        <span className="px-hk-day tba" aria-hidden>
          <small>Date</small>
          <b>?</b>
        </span>
      )}
      <div className="px-hk-what">
        <h3>
          <Link href={`/hackathons/${e.slug}`}>{e.name}</Link>
        </h3>
        <p>
          {when ?? "Dates not listed yet"}, {place(e)}
        </p>
      </div>
      {(e.applyBy || size || e.nearby || e.firstOnline) && (
        <ul className="px-hk-tags" aria-label="Details">
          {e.applyBy && (
            <Tag icon="clock">
              {closed
                ? "Applications closed"
                : `Apply by ${dayMonth(e.applyBy)}`}
            </Tag>
          )}
          {size && <Tag icon="users">{size}</Tag>}
          {e.firstOnline && <Tag icon="web">First round online</Tag>}
          {e.nearby && <Tag icon="home">Sector V, near campus</Tag>}
        </ul>
      )}
      {e.starts && <AddToCalendar e={e} className="dark px-hk-cal" />}
    </li>
  );
}

/** no `download`: a phone that can add an event offers to, instead of only saving the file */
export const AddToCalendar = ({
  e,
  className,
}: {
  e: Hackathon;
  className: string;
}) => (
  <a
    className={`px-btn ${className}`}
    href={asset(`/hackathons/${e.slug}/calendar.ics`)}
    aria-label={`Add to calendar: ${e.name}`}
  >
    <PixelMark name="event" size={18} />
    Add to calendar
  </a>
);

const Tag = ({
  icon,
  children,
}: {
  icon: SpriteName | "web";
  children: React.ReactNode;
}) => (
  <li>
    {icon === "web" ? (
      <SpriteIcon name="web" />
    ) : (
      <PixelSprite name={icon} size={12} />
    )}
    <span>{children}</span>
  </li>
);
