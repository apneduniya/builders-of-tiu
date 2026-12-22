"use client";

import { useMe } from "@/hooks/use-me";

/** Shown only to the person this profile is about. */
export function OwnerOnly({
  id,
  children,
}: {
  id: string;
  children: React.ReactNode;
}) {
  return useMe() === id ? children : null;
}
