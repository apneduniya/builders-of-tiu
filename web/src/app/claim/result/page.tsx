import type { Metadata } from "next";
import { Suspense } from "react";
import { ClaimResult } from "@/features/claim/claim-result";

export const metadata: Metadata = {
  title: "Claim your profile",
  robots: { index: false },
};

export default function ResultPage() {
  return (
    <div className="mx-auto w-full max-w-[472px] px-4 pt-14 pb-16">
      <Suspense>
        <ClaimResult />
      </Suspense>
    </div>
  );
}
