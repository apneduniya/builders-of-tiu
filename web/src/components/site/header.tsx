import Link from "next/link";
import { PixelSprite } from "@/components/pixel/sprite";
import { AccountLink } from "@/features/claim/account-link";
import { SearchCommand } from "@/features/search/search-command";
import { CLAIMS } from "@/lib/claims";
import { MobileMenu } from "./mobile-menu";
import { NavLinks } from "./nav-links";

export function SiteHeader() {
  return (
    <header className="relative z-40 bg-white">
      <div className="px-bar">
        <Link href="/" className="px-brand" aria-label="Builders of TIU, home">
          <PixelSprite name="logo" size={24} />
          Builders of TIU
        </Link>
        <nav aria-label="Main" className="px-nav">
          <NavLinks />
          <SearchCommand />
          {CLAIMS && <AccountLink />}
          <MobileMenu />
        </nav>
      </div>
    </header>
  );
}
