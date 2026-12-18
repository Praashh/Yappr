"use client";

import posthog from "posthog-js";

function isClientPostHogEnabled(): boolean {
  return (
    typeof window !== "undefined" &&
    process.env.NODE_ENV === "production" &&
    Boolean(process.env.NEXT_PUBLIC_POSTHOG_KEY)
  );
}

/**
 * Capture a high-signal client-side analytics event without throwing if PostHog is disabled.
 */
export function captureClientEvent(
  event: string,
  properties?: Record<string, unknown>,
) {
  if (!isClientPostHogEnabled()) return;
  posthog.capture(event, properties);
}

/**
 * Capture a client-side exception in PostHog Error Tracking.
 */
export function captureClientException(
  error: unknown,
  properties?: Record<string, unknown>,
) {
  if (!isClientPostHogEnabled()) return;
  posthog.captureException(error, properties);
}
