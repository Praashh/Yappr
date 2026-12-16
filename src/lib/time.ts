import type { User } from "@prisma/client";

/** Free trial: 300 seconds (5 minutes), 7-day expiry. */
export const FREE_TRIAL_SECONDS = 300;
export const WEEK_PASS_SECONDS = 2400; // 40 minutes
export const TOP_UP_SECONDS = 1800; // 30 minutes
export const PASS_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

/** Returns the user's effective seconds remaining, applying plan expiry. */
export function getEffectiveSeconds(user: Pick<User, "secondsRemaining" | "planExpiresAt">): number {
  if (!user.planExpiresAt || user.planExpiresAt < new Date()) {
    return 0;
  }
  return Math.max(0, user.secondsRemaining);
}

/** Whether the user has an active plan with time left. */
export function hasPlanActive(user: Pick<User, "secondsRemaining" | "planExpiresAt">): boolean {
  return getEffectiveSeconds(user) > 0;
}
