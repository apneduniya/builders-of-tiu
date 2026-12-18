import type { Metadata } from "next";
import { Suspense } from "react";
import { SceneCard } from "@/components/pixel/scene-card";
import { ClaimResult } from "@/features/claim/claim-result";

export const metadata: Metadata = {
  title: "Claim your profile",
  robots: { index: false },
};

export default function ResultPage() {
  return (
    <SceneCard scene="river" seed={8}>
      <Suspense>
        <ClaimResult />
      </Suspense>
    </SceneCard>
  );
}
