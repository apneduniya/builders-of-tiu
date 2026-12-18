import Link from "next/link";
import { PixelSprite } from "@/components/pixel/sprite";
import { CLAIMS } from "@/lib/claims";
import { snapshot } from "@/lib/data";

export function SiteFooter() {
  const s = snapshot();
  const updated = new Date(s.generatedAt)
    .toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
      timeZone: "Asia/Kolkata",
    })
    .toLowerCase();
  return (
    <footer className="px-foot">
      <nav aria-label="footer" className="px-foot-in">
        <div>
          <Link href="/" className="px-brand">
            <PixelSprite name="bot" />
            builders of tiu
          </Link>
          <p>
            tiu students ranked on what they ship. built by{" "}
            <a href="https://github.com/apneduniya">adarsh gupta</a>.
          </p>
        </div>
        <div>
          <h2>boards</h2>
          <Link href="/">github</Link>
          <Link href="/leetcode">leetcode</Link>
          <Link href="/graduates">graduates</Link>
        </div>
        <div>
          <h2>about</h2>
          <Link href="/method">how ranking works</Link>
          {CLAIMS && <Link href="/me">manage your profile</Link>}
          <a href="https://github.com/apneduniya/builders-of-tiu">
            source code
          </a>
        </div>
      </nav>
      <p className="px-foot-fine">
        public github and leetcode data, updated {updated} ist.{" "}
        <Link href="/method#changelog">scoring v{s.scoringVersion}</Link> is
        open.
      </p>
    </footer>
  );
}
