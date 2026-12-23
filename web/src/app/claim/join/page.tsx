import type { Metadata } from "next";
import { SceneCard } from "@/components/pixel/scene-card";
import { JoinForm } from "@/features/claim/join-form";

export const metadata: Metadata = {
  title: "Claim your place",
  robots: { index: false },
};

export default function JoinPage() {
  return (
    <SceneCard scene="river" seed={8}>
      <JoinForm />
    </SceneCard>
  );
}
