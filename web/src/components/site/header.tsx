import Link from "next/link";
import { PixelSprite } from "@/components/pixel/sprite";
import { AccountLink } from "@/features/claim/account-link";
import { SearchCommand } from "@/features/search/search-command";
import { CLAIMS } from "@/lib/claims";
import { NavLinks } from "./nav-links";

export function SiteHeader() {
  return (
    <header className="relative z-40 bg-white">
      <div className="px-bar">
        <Link href="/" className="px-brand" aria-label="builders of tiu, home">
          <PixelSprite name="bot" />
          builders of tiu
        </Link>
        <nav aria-label="main" className="px-nav">
          <NavLinks />
          <SearchCommand />
          {CLAIMS && <AccountLink />}
        </nav>
      </div>
    </header>
  );
}
