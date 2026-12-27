"use client";

import Link from "next/link";
import { PixelSprite } from "@/components/pixel/sprite";
import { useSessionId } from "@/hooks/use-session";

/** For its maker, signed in: the form that filled this page. */
export function EditProject({ owner, repo }: { owner: string; repo: string }) {
  if (useSessionId() !== owner) return null;
  return (
    <Link
      className="px-chip"
      href={`/projects/new?repo=${encodeURIComponent(repo)}`}
    >
      <PixelSprite name="pencil" size={12} />
      Edit
    </Link>
  );
}
