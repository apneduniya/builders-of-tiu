// The parts of PostHog the site uses, added to its small core (components/site/analytics.tsx). The usual import brings
// surveys, product tours, feature flags, chat and more: twice the code, none of it switched on here.
import {
  AnalyticsExtensions,
  ErrorTrackingExtensions,
  SessionReplayExtensions,
} from "posthog-js/dist/extension-bundles";

/** clicks, page changes, heatmaps, dead clicks, web vitals; errors; and the recording */
export const parts = {
  ...AnalyticsExtensions,
  ...ErrorTrackingExtensions,
  ...SessionReplayExtensions,
};
