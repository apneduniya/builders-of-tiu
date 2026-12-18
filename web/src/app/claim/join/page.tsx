import type { Metadata } from "next";
import { JoinForm } from "@/features/claim/join-form";

export const metadata: Metadata = {
  title: "Ask to be added",
  robots: { index: false },
};

export default function JoinPage() {
  return (
    <div className="mx-auto w-full max-w-[472px] px-4 pt-14 pb-16">
      <JoinForm />
    </div>
  );
}
