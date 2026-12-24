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
import { SiteFooter } from "@/components/site/footer";
import { Freshness } from "@/components/site/freshness";
import { Grab } from "@/components/site/grab";
import { SiteHeader } from "@/components/site/header";
import { HoverPrefetch } from "@/components/site/hover-prefetch";
import { Providers } from "@/components/site/providers";
import { IconSprite } from "@/components/site/sprite";
import { ORIGIN } from "@/lib/site";
import { version } from "@/lib/version";
import "./globals.css";

const general = localFont({
  variable: "--font-general",
  src: [
    { path: "./fonts/GeneralSans-400.woff2", weight: "400" },
    { path: "./fonts/GeneralSans-500.woff2", weight: "500" },
    { path: "./fonts/GeneralSans-600.woff2", weight: "600" },
  ],
});
// headings and the wordmark (--px-display); everything else is General Sans
const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  axes: ["opsz"],
});
const pixelify = Pixelify_Sans({
  variable: "--font-pixelify",
  subsets: ["latin"],
  weight: ["500", "600"],
  preload: false, // a few numbers: the text people read comes first
});
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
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

export default async function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en-IN"
      suppressHydrationWarning
      className={`${general.variable} ${geistMono.variable} ${bricolage.variable} ${pixelify.variable} antialiased`}
    >
      <body className="px-page flex min-h-dvh flex-col">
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
          <AwayTitle />
          <Freshness version={await version()} />
          <Analytics />
        </Providers>
      </body>
    </html>
  );
}
