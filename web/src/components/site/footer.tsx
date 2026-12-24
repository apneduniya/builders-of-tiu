import Link from "next/link";
import { Heart } from "@/components/pixel/heart";
import { PixelMark } from "@/components/pixel/mark";
import { CLAIMS } from "@/lib/claims";
import { people, person } from "@/lib/data";
import { REPO } from "@/lib/stars";
import { Avatar } from "./avatar";
import { WallView } from "./wall-view";

const MAKER = "apneduniya";

export function SiteFooter() {
  const maker = person(MAKER);
  return (
    <footer className="px-foot">
      <WallView n={people().length}>
        <nav aria-label="Footer" className="px-foot-in">
          <div>
            <Link href="/" className="px-brand">
              <PixelMark name="logo" size={36} />
              Builders of TIU
            </Link>
            <p>TIU students, ranked on what they ship.</p>
          </div>
          <div>
            <h2>Boards</h2>
            <Link href="/">GitHub</Link>
            <Link href="/leetcode">LeetCode</Link>
            <Link href="/activity">Activity</Link>
            <Link href="/students">All students</Link>
            <Link href="/hackathons">Hackathons</Link>
          </div>
          <div>
            <h2>About</h2>
            <Link href="/method">How ranking works</Link>
            <Link href="/coding-at-tiu">Coding at TIU</Link>
            {CLAIMS && <Link href="/me">Manage your profile</Link>}
            <a href={REPO} target="_blank" rel="noopener">
              Source code
            </a>
          </div>
        </nav>
        <p className="px-foot-by">
          <span>Built with</span> <Heart /> <span>by</span>{" "}
          <a
            href="https://thatsmeadarsh.com/"
            target="_blank"
            rel="noopener noreferrer"
          >
            {maker?.avatar && (
              <Avatar id={MAKER} name={maker.name} has size={24} />
            )}
            <span>Adarsh Gupta</span>
          </a>
        </p>
        <p className="px-foot-note">
          We record how the site is used to improve it. If you connect GitHub,
          that includes your GitHub name.
        </p>
      </WallView>
    </footer>
  );
}
