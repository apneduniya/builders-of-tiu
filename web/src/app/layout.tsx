import type { Metadata, Viewport } from "next";
import {
  Bricolage_Grotesque,
  Geist_Mono,
  Pixelify_Sans,
} from "next/font/google";
import localFont from "next/font/local";
import { EmblemFrameSprite } from "@/components/pixel/emblem-sprite";
import { StepLoops } from "@/components/pixel/step-loops";
import { Analytics } from "@/components/site/analytics";
import { AwayTitle } from "@/components/site/away-title";
import { EarlyClicks } from "@/components/site/early-clicks";
import { SiteFooter } from "@/components/site/footer";
import { Freshness } from "@/components/site/freshness";
import { Grab } from "@/components/site/grab";
import { SiteHeader } from "@/components/site/header";
import { HoverPrefetch } from "@/components/site/hover-prefetch";
import { Opening } from "@/components/site/opening";
import { Providers } from "@/components/site/providers";
import { IconSprite } from "@/components/site/sprite";
import { ORIGIN } from "@/lib/site";
import "./globals.css";

// One file holds every weight, half the size of three. Each weight is still named on its own, so 550 keeps falling on 600.
const general = localFont({
  variable: "--font-general",
  src: [
    { path: "./fonts/GeneralSans-Variable.woff2", weight: "400" },
    { path: "./fonts/GeneralSans-Variable.woff2", weight: "500" },
    { path: "./fonts/GeneralSans-Variable.woff2", weight: "600" },
  ],
  // Next would size its stand-in by the file's boldest weight; ours (pixel.css) goes by the regular one
  adjustFontFallback: false,
  fallback: ["General Sans Fallback"],
});
// Headings and the wordmark (--px-display), then numbers (--px-mono); everything else is General Sans. Each comes twice:
// first the letters nearly every page needs (scripts/small-fonts.py), then the whole font, fetched only for a letter the
// first lacks.
const heading = localFont({
  variable: "--font-heading-first",
  src: "../fonts/BricolageGrotesque-600.woff2",
  weight: "600",
  adjustFontFallback: false, // the next in line is the whole font
});
const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  axes: ["opsz"],
  preload: false,
});
const numbers = localFont({
  variable: "--font-numbers-first",
  src: "../fonts/GeistMono.woff2",
  weight: "400 700",
  adjustFontFallback: false,
});
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  preload: false,
});
// a few tiny tags
const pixelify = Pixelify_Sans({
  variable: "--font-pixelify",
  subsets: ["latin"],
  weight: ["500", "600"],
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(ORIGIN),
  title: {
    default: "Builders of TIU: Techno India University coders, ranked",
    template: "%s · Builders of TIU",
  },
  description:
    "Techno India University students ranked on what they ship on GitHub and solve on LeetCode. Every rank explains itself.",
  // "./" is each page's own address, so ?sort= and ?utm_ copies count as one page in search
  alternates: { canonical: "./" },
  openGraph: { type: "website", siteName: "Builders of TIU" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: [{ color: "#ffffff" }],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en-IN"
      suppressHydrationWarning
      className={`${general.variable} ${heading.variable} ${bricolage.variable} ${numbers.variable} ${geistMono.variable} ${pixelify.variable} antialiased`}
    >
      <body className="px-page flex min-h-dvh flex-col">
        <EarlyClicks />
        <IconSprite />
        <EmblemFrameSprite />
        <StepLoops />
        <Grab />
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-md focus:bg-card focus:px-3 focus:py-2 focus:outline-2"
        >
          Skip to content
        </a>
        <Providers>
          <SiteHeader />
          <main id="main" className="flex-1">
            {children}
          </main>
          <SiteFooter />
          <HoverPrefetch />
          <Opening />
          <AwayTitle />
          <Freshness />
          <Analytics />
        </Providers>
      </body>
    </html>
  );
}
