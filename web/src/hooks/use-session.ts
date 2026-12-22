"use client";

import { usePage } from "@/lib/store";

/** The signed-in owner's profile id, or null. */
export const useSessionId = () => usePage((s) => s.session);
