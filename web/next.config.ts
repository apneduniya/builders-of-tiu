import { join } from "node:path";
import type { NextConfig } from "next";

// Pages are drawn on Cloudflare when their data changes and kept until it changes again (ADR 0015).
// Served at the domain root for now. Set BASE_PATH (e.g. "/tiu") to serve it under a path later,
// when other colleges join on buildersof.tech; raw URLs go through lib/base.ts so they follow along.
const basePath = process.env.BASE_PATH ?? "";

// THREAT-MODEL.md 3b. The site loads nothing from other origins.
const dev = process.env.NODE_ENV === "development";
const SECURITY = [
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data:",
      "font-src 'self'",
      "connect-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self' https://github.com",
      "object-src 'none'",
    ].join("; "),
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), interest-cohort=()",
  },
  { key: "X-Frame-Options", value: "DENY" },
];

const nextConfig: NextConfig = {
  basePath,
  env: {
    NEXT_PUBLIC_BASE_PATH: basePath,
    // visits are counted only on this address, never in dev, previews or tests (components/site/analytics.tsx)
    NEXT_PUBLIC_SITE_URL: process.env.SITE_URL ?? "",
    // PostHog project key (public by design); empty leaves PostHog out
    NEXT_PUBLIC_POSTHOG_KEY: process.env.NEXT_PUBLIC_POSTHOG_KEY ?? "",
    // claimed profiles switch (lib/claims.ts); "1" only once the GitHub OAuth app exists
    NEXT_PUBLIC_CLAIMS: process.env.NEXT_PUBLIC_CLAIMS ?? "",
    // open tabs listen for new releases (hooks/use-live.ts); "1" where the Worker answers
    NEXT_PUBLIC_LIVE: process.env.NEXT_PUBLIC_LIVE ?? "",
    // names this deploy's code (lib/code.ts)
    NEXT_PUBLIC_CODE: process.env.NEXT_PUBLIC_CODE ?? "",
    // the GitHub App for verified private work (ADR 0008); empty hides that option
    NEXT_PUBLIC_GITHUB_APP_SLUG: process.env.NEXT_PUBLIC_GITHUB_APP_SLUG ?? "",
  },
  trailingSlash: true,
  images: { unoptimized: true }, // the pipeline's pictures are already the right size
  typedRoutes: true,
  reactStrictMode: true,
  poweredByHeader: false,
  // for what the Worker draws; files it doesn't draw get theirs from public/_headers
  headers: async () => [
    { source: "/:path*", headers: SECURITY },
    ...["/me/:path*", "/claim/:path*", "/welcome/:path*"].map((source) => ({
      source,
      headers: [{ key: "X-Robots-Tag", value: "noindex" }],
    })),
  ],
  // dev only: lets the dev server be opened over Tailscale (hot reload is blocked for other hosts)
  allowedDevOrigins: ["100.95.71.119", "vmi3697750.tail1b069d.ts.net"],
  // Tailwind v4 through its Turbopack loader (node_modules/next/dist/docs/app/getting-started/css.md)
  turbopack: {
    // the repo root, so the browser can use the pipeline's shared claim rules (pipeline/src/claims-shared.ts)
    root: join(import.meta.dirname, ".."),
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
  experimental: {
    // a new worktree's first build or dev server starts from another checkout's cache, for a quarter of the CPU. Never the
    // live site: that one builds only from its own (scripts/deploy.sh sets SITE_URL)
    turbopackSeedCacheFromWorktree: !process.env.SITE_URL,
    optimizePackageImports: ["reicon-react", "recharts", "motion"],
  },
};

export default nextConfig;
