import type { NextConfig } from "next";

// Static export (ADR 0001/0003): the whole site is files built from data/public/snapshot.json.
// Served at the domain root for now. Set BASE_PATH (e.g. "/tiu") to serve it under a path later,
// when other colleges join on buildersof.tech; raw URLs go through lib/base.ts so they follow along.
const basePath = process.env.BASE_PATH ?? "";

const nextConfig: NextConfig = {
  basePath,
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true }, // avatars are already resized WebP from the pipeline
  typedRoutes: true,
  reactStrictMode: true,
  poweredByHeader: false,
  // Tailwind v4 through its Turbopack loader (node_modules/next/dist/docs/app/getting-started/css.md)
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
  experimental: {
    optimizePackageImports: ["reicon-react", "recharts", "motion"],
  },
};

export default nextConfig;
