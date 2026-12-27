import type { Metadata } from "next";
import { Suspense } from "react";
import { ProjectForm } from "@/features/projects/project-form";
import "@/features/activity/activity.css";
import "@/features/projects/projects.css";
import "@/features/projects/project-form.css";

export const metadata: Metadata = {
  title: "Add your project",
  description:
    "Put a project you built on Builders of TIU: pick its repository and most of the page fills itself in.",
  robots: { index: false },
};

// The page is static; everything personal comes from /api/me/projects after it loads (ADR 0018).
export default function NewProjectPage() {
  return (
    <Suspense>
      <ProjectForm />
    </Suspense>
  );
}
