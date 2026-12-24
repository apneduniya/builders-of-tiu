"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { cleanEvent, cleanUrl, onLiveSite } from "@/lib/analytics";
import { BASE } from "@/lib/base";
import { idle, untouched } from "@/lib/quiet";
import { usePage } from "@/lib/store";

const KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const live = () =>
  onLiveSite(window.location.origin, process.env.NEXT_PUBLIC_SITE_URL);

type PostHog = typeof import("posthog-js").default;

/**
 * PostHog for every visit (ADR 0013): pages, clicks, scroll depth, heatmaps and a recording, sent through our own
 * address. No cookie: the browser is remembered in its storage. What people type is never recorded.
 *
 * It comes in steps, because all at once it froze a mid-range phone for two seconds just as people start to scroll:
 * the code, then the start (pages and clicks count from here), and the recorder last (startRecording).
 */
async function startPostHog(key: string): Promise<PostHog> {
  // these two put themselves where posthog-js looks, so it never fetches a script from elsewhere
  const [{ default: posthog }] = await Promise.all([
    import("posthog-js"),
    import("posthog-js/dist/dead-clicks-autocapture"),
  ]);
  await idle();
  posthog.init(key, {
    api_host: `${window.location.origin}/api/p`,
    ui_host: "https://us.posthog.com",
    persistence: "localStorage",
    person_profiles: "always",
    capture_pageview: "history_change",
    capture_pageleave: true,
    autocapture: true,
    capture_heatmaps: true,
    capture_dead_clicks: true,
    disable_session_recording: true, // until startRecording
    session_recording: {
      maskAllInputs: true,
      maskTextSelector: "code", // the one-time LeetCode code
      maskCapturedNetworkRequestFn: (r) => ({
        ...r,
        name: r.name && cleanUrl(r.name),
      }),
    },
    disable_surveys: true,
    disable_external_dependency_loading: true,
    advanced_disable_feature_flags: true,
    before_send: (e) => e && cleanEvent(e),
  });
  return posthog;
}

/** The recorder first copies the whole page, which stops everything else: it waits until nobody is touching the page. */
async function startRecording(posthog: PostHog, gone: () => boolean) {
  await new Promise((r) => setTimeout(r, RECORD_AFTER_MS));
  await import("posthog-js/dist/posthog-recorder");
  await untouched(700, 10_000);
  await idle();
  if (!gone()) posthog.startSessionRecording();
}
const RECORD_AFTER_MS = 4000;

/** Visits carry the GitHub name of whoever is signed in; signing out starts a new, nameless visitor. */
function nameVisitor(posthog: PostHog, session: string | null) {
  const named = posthog.get_property("$user_id") as string | undefined;
  if (named && named !== session) posthog.reset();
  if (session && named !== session)
    posthog.identify(session, { name: session, github: session });
}

/** Counts visits on the published site, after the page has loaded and never in its way. */
export function Analytics() {
  const path = usePathname();

  useEffect(() => {
    if (!live()) return;
    void fetch("/api/visit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: path.replace(BASE, "") || "/" }),
      keepalive: true,
    }).catch(() => undefined);
  }, [path]);

  useEffect(() => {
    if (!KEY || !live()) return;
    let off = () => {};
    let gone = false;
    const t = setTimeout(() => {
      startPostHog(KEY)
        .then((posthog) => {
          if (gone) return;
          nameVisitor(posthog, usePage.getState().session);
          off = usePage.subscribe((s, was) => {
            if (s.session !== was.session) nameVisitor(posthog, s.session);
          });
          return startRecording(posthog, () => gone);
        })
        .catch(() => undefined);
    }, 1500);
    return () => {
      gone = true;
      clearTimeout(t);
      off();
    };
  }, []);

  return null;
}
