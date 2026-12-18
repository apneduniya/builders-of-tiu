import type { Metadata } from "next";
import { Suspense } from "react";
import { Settings } from "@/features/claim/settings";

export const metadata: Metadata = {
  title: "Your profile",
  robots: { index: false },
};

// Spec screens 4 and 7. The page is static; everything personal comes from /api/me after it loads.
export default function MePage() {
  return (
    <Suspense>
      <Settings />
    </Suspense>
  );
}
