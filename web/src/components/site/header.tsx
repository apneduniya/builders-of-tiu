import Link from "next/link";
import { AccountLink } from "@/features/claim/account-link";
import { SearchCommand } from "@/features/search/search-command";
import { Logo } from "./logo";
import { NavLinks } from "./nav-links";
import { ThemeToggle } from "./theme-toggle";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card/85 backdrop-blur-md supports-[backdrop-filter]:bg-card/75">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 font-semibold tracking-tight"
          aria-label="Builders of TIU, home"
        >
          <Logo />
          <span className="hidden sm:inline">Builders of TIU</span>
        </Link>
        <NavLinks />
        <div className="ml-auto flex flex-1 items-center justify-end gap-1 sm:flex-none">
          <SearchCommand />
          <ThemeToggle />
          <AccountLink />
        </div>
      </div>
    </header>
  );
}
