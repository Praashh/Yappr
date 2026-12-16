import { TRPCError } from "@trpc/server";
import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc";
import { getEffectiveSeconds } from "~/lib/time";
import { PASS_DURATION_MS } from "~/lib/time";

export const userRouter = createTRPCRouter({
  me: protectedProcedure.query(({ ctx }) => {
    const { user } = ctx;
    const effectiveSeconds = getEffectiveSeconds(user);
    const planActive =
      !!user.planExpiresAt && user.planExpiresAt > new Date() && effectiveSeconds > 0;

    return {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      profileImageUrl: user.profileImageUrl,
      secondsRemaining: effectiveSeconds,
      planExpiresAt: user.planExpiresAt,
      planActive,
    };
  }),

  /** Dev-only: set secondsRemaining to 10 for paywall testing. Refuses to run in production. */
  devResetSeconds: protectedProcedure.mutation(async ({ ctx }) => {
    if (process.env.NODE_ENV === "production") {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "Not available in production",
      });
    }

    await ctx.db.user.update({
      where: { id: ctx.user.id },
      data: {
        secondsRemaining: 10,
        planExpiresAt: new Date(Date.now() + PASS_DURATION_MS),
      },
    });

    return { success: true };
  }),
});
