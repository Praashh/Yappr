"use client";

import { useEffect, useRef } from "react";
import { useUser } from "@clerk/nextjs";
import posthog from "posthog-js";

/**
 * Syncs Clerk authentication state with PostHog person profiles.
 * Uses `identified_only` mode so anonymous visitors do not consume person profiles.
 */
export function PostHogIdentify() {
  const { isLoaded, isSignedIn, user } = useUser();
  const lastIdentifiedId = useRef<string | null>(null);

  useEffect(() => {
    if (
      !isLoaded ||
      process.env.NODE_ENV !== "production" ||
      !process.env.NEXT_PUBLIC_POSTHOG_KEY
    ) {
      return;
    }

    if (isSignedIn && user) {
      if (lastIdentifiedId.current !== user.id) {
        posthog.identify(user.id, {
          email: user.primaryEmailAddress?.emailAddress,
          name: user.fullName ?? undefined,
        });
        lastIdentifiedId.current = user.id;
      }
    } else if (lastIdentifiedId.current !== null) {
      posthog.reset();
      lastIdentifiedId.current = null;
    }
  }, [isLoaded, isSignedIn, user]);

  return null;
}
