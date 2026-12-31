import type { Metadata } from "next";
import { river } from "@/components/pixel/river-bundle";
import { Welcome } from "@/features/welcome/welcome";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Welcome",
  robots: { index: false },
};

// Straight after claiming or joining. Static like every page; who it is for comes from /api/me.
export default function WelcomePage() {
  return <Welcome scene={river().src} site={SITE} />;
}
