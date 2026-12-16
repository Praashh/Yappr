import "server-only";

import { currentUser } from "@clerk/nextjs/server";

import { db } from "~/server/db";
import { FREE_TRIAL_SECONDS, PASS_DURATION_MS } from "~/lib/time";

/**
 * Ensures a database User record exists for the given Clerk user ID.
 * Falls back to fetching the user from Clerk if the webhook has not synced yet
 * (e.g. during local development without a tunnel).
 *
 * On first creation, grants a free trial (300 seconds, 7-day expiry).
 */
export async function ensureUser(clerkId: string) {
  const existing = await db.user.findUnique({
    where: { clerkId },
  });
  if (existing) {
    return existing;
  }

  const clerkUser = await currentUser();
  if (!clerkUser || clerkUser.id !== clerkId) {
    return null;
  }

  const primaryEmail =
    clerkUser.emailAddresses.find(
      (email) => email.id === clerkUser.primaryEmailAddressId,
    )?.emailAddress ?? clerkUser.emailAddresses[0]?.emailAddress;

  if (!primaryEmail) {
    return null;
  }

  return db.user.upsert({
    where: { clerkId },
    create: {
      clerkId,
      email: primaryEmail,
      firstName: clerkUser.firstName,
      lastName: clerkUser.lastName,
      profileImageUrl: clerkUser.imageUrl,
      secondsRemaining: FREE_TRIAL_SECONDS,
      planExpiresAt: new Date(Date.now() + PASS_DURATION_MS),
    },
    update: {
      email: primaryEmail,
      firstName: clerkUser.firstName,
      lastName: clerkUser.lastName,
      profileImageUrl: clerkUser.imageUrl,
    },
  });
}
