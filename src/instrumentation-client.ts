import posthog from "posthog-js";

const posthogKey = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const isProduction = process.env.NODE_ENV === "production";

if (typeof window !== "undefined" && isProduction && posthogKey) {
  posthog.init(posthogKey, {
    api_host: "/ingest",
    ui_host: process.env.NEXT_PUBLIC_POSTHOG_HOST ?? "https://us.i.posthog.com",
    defaults: "2025-11-30",
    capture_exceptions: true,
    capture_pageview: "history_change",
    person_profiles: "identified_only",
    autocapture: false,
    disable_session_recording: true,
  });
}
