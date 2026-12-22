// Timeline, adapted from HextaUI's (MIT, https://hextaui.com, `ui-sdk-timeline`): the same parts, drawn on the server
// in our own styles (pixel.css .px-tl) without its client library, since ours has no steps to complete.
type Children = { children: React.ReactNode };

export function Timeline({ children, label }: Children & { label: string }) {
  return (
    <ol className="px-tl" aria-label={label}>
      {children}
    </ol>
  );
}

/** One moment. `start` is where the line begins, quieter than what came after. */
export function TimelineItem({
  children,
  start,
}: Children & { start?: boolean }) {
  return <li data-start={start ? "" : undefined}>{children}</li>;
}

/** The picture on the line. The connector to the next item is drawn under it. */
export function TimelineMarker({ children }: Children) {
  return (
    <span className="mk" aria-hidden>
      {children}
    </span>
  );
}

export function TimelineTitle({ children }: Children) {
  return <div className="ti">{children}</div>;
}

export function TimelineTime({
  children,
  dateTime,
}: Children & { dateTime: string }) {
  return (
    <time className="px-fd-date" dateTime={dateTime}>
      {children}
    </time>
  );
}

export function TimelineDescription({ children }: Children) {
  return <div className="de">{children}</div>;
}
