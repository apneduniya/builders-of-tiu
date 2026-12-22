import Link from "next/link";
import { PixelMark } from "@/components/pixel/mark";
import { AccountLink } from "@/features/claim/account-link";
import { SearchCommand } from "@/features/search/search-command";
import { CLAIMS } from "@/lib/claims";
import { MobileMenu } from "./mobile-menu";
import { NavLinks } from "./nav-links";

export function SiteHeader() {
  return (
    <header className="px-header relative z-40 bg-white">
      <div className="px-bar">
        <Link href="/" className="px-brand" aria-label="Builders of TIU, home">
          <PixelMark name="logo" size={36} />
          Builders of TIU
        </Link>
        <nav aria-label="Main" className="px-nav">
          <NavLinks />
          <div className="px-hrail">
            <SearchCommand />
            {CLAIMS && <AccountLink />}
            <MobileMenu />
          </div>
        </nav>
      </div>
    </header>
  );
}
