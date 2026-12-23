import { join } from "node:path";
import type { NextConfig } from "next";

// Static export (ADR 0001/0003): the whole site is files built from data/public/snapshot.json.
// Served at the domain root for now. Set BASE_PATH (e.g. "/tiu") to serve it under a path later,
// when other colleges join on buildersof.tech; raw URLs go through lib/base.ts so they follow along.
const basePath = process.env.BASE_PATH ?? "";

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
    // the GitHub App for verified private work (ADR 0008); empty hides that option
    NEXT_PUBLIC_GITHUB_APP_SLUG: process.env.NEXT_PUBLIC_GITHUB_APP_SLUG ?? "",
  },
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true }, // avatars are already resized WebP from the pipeline
  typedRoutes: true,
  reactStrictMode: true,
  poweredByHeader: false,
  // runs at build time to make the hero scene's own scripts (components/pixel/river-bundle.ts); a native binary, so
  // it is required, never bundled
  serverExternalPackages: ["esbuild"],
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
    optimizePackageImports: ["reicon-react", "recharts", "motion"],
  },
};

export default nextConfig;
