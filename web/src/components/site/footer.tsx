import Link from "next/link";
import { Heart } from "@/components/pixel/heart";
import { PixelMark } from "@/components/pixel/mark";
import { CLAIMS } from "@/lib/claims";
import { frame } from "@/lib/data";
import { MAKER } from "@/lib/frame";
import { REPO } from "@/lib/stars";
import { Avatar } from "./avatar";
import { WallView } from "./wall-view";

export async function SiteFooter() {
  const { people, maker } = await frame();
  return (
    <footer className="px-foot">
      <WallView n={people}>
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
            <Link href="/projects">Projects</Link>
            <Link href="/hackathons">Hackathons</Link>
          </div>
          <div>
            <h2>About</h2>
            <Link href="/method">How ranking works</Link>
            <Link href="/coding-at-tiu">Coding at TIU</Link>
            <Link href="/changelog">Changelog</Link>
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
            {maker && <Avatar id={MAKER} name={maker} has size={24} />}
            <span>Adarsh Gupta</span>
          </a>
        </p>
        <p className="px-foot-note">
          Made by a TIU student. Not run by GitHub or the university. We record
          how the site is used to improve it.
        </p>
      </WallView>
    </footer>
  );
}
