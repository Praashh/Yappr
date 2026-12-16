import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc";
import { getEffectiveSeconds } from "~/lib/time";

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
});
