import Link from "next/link";
import { PixelMark } from "@/components/pixel/mark";
import { asset } from "@/lib/base";
import { CLAIMS } from "@/lib/claims";
import { snapshot } from "@/lib/data";
import { ClockLine } from "./clock-line";
import { WALLS } from "./wall";
import { wallFile } from "./wall-art";
import { WallView, YourBrickLine } from "./wall-view";

export function SiteFooter() {
  const s = snapshot();
  const n = s.people.length;
  const updated = new Date(s.generatedAt).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
  return (
    <footer className="px-foot">
      <nav aria-label="Footer" className="px-foot-in">
        <div>
          <Link
            href="/"
            className="px-brand"
            aria-label="Builders of TIU, home"
          >
            <PixelMark name="logo" size={36} />
          </Link>
          <p className="px-foot-say">TIU students, ranked on what they ship.</p>
          <p>
            Built by <a href="https://github.com/apneduniya">Adarsh Gupta</a>.
          </p>
        </div>
        <div>
          <h2>Boards</h2>
          <Link href="/">GitHub</Link>
          <Link href="/leetcode">LeetCode</Link>
          <Link href="/activity">Activity</Link>
        </div>
        <div>
          <h2>About</h2>
          <Link href="/method">How ranking works</Link>
          {CLAIMS && <Link href="/me">Manage your profile</Link>}
          <a href="https://github.com/apneduniya/builders-of-tiu">
            Source code
          </a>
        </div>
      </nav>
      <div className="px-foot-fine">
        <p>
          Public GitHub and LeetCode data, updated {updated} IST.{" "}
          <Link href="/method#changelog">Scoring v{s.scoringVersion}</Link> is
          open.
          <ClockLine />
        </p>
        <p>
          <b className="px-num">{n}</b> students, one brick each.
          <YourBrickLine />
        </p>
      </div>
      <WallView n={n}>
        <picture>
          {WALLS.map((size) => {
            const { file, w, h } = wallFile(size, n);
            const src = asset(`/wall/${file}`);
            return size.min ? (
              <source
                key={size.min}
                media={`(min-width: ${size.min}px)`}
                srcSet={src}
                width={w}
                height={h}
              />
            ) : (
              // biome-ignore lint/performance/noImgElement: a pixel drawing, already the exact size it is shown at
              <img
                key={size.min}
                src={src}
                width={w}
                height={h}
                alt=""
                loading="lazy"
                decoding="async"
              />
            );
          })}
        </picture>
      </WallView>
    </footer>
  );
}
