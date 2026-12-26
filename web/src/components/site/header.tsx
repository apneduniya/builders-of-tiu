import Link from "next/link";
import { PixelMark } from "@/components/pixel/mark";
import { Account } from "@/features/claim/account";
import { SearchCommand } from "@/features/search/search-command";
import { CLAIMS } from "@/lib/claims";
import { repoStars } from "@/lib/repo";
import { starCount } from "@/lib/stars";
import { InlineScript } from "./inline-script";
import { MobileMenu } from "./mobile-menu";
import { NavLinks } from "./nav-links";
import { StarLink } from "./star-link";

// before first paint, so someone signed in never sees "Connect GitHub" flash where their name goes (account.css);
// store.ts keeps it right afterwards
const SIGNED_IN =
  'if(/(^|; *)bt_in=[^;]/.test(document.cookie))document.documentElement.setAttribute("data-in","")';

export async function SiteHeader() {
  const stars = await repoStars();
  return (
    <header className="px-header relative z-40 bg-white">
      {CLAIMS && <InlineScript code={SIGNED_IN} />}
      <div className="px-bar">
        <Link href="/" className="px-brand" aria-label="Builders of TIU, home">
          <PixelMark name="logo" size={36} />
          Builders of TIU
        </Link>
        <nav aria-label="Main" className="px-nav">
          <NavLinks />
          <div className="px-hrail">
            <SearchCommand />
            <StarLink stars={stars} />
            {CLAIMS && <Account />}
            <MobileMenu stars={starCount(stars)} />
          </div>
        </nav>
      </div>
    </header>
  );
}
