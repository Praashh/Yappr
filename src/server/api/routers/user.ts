import { z } from "zod";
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
      nativeLanguage: user.nativeLanguage,
      targetLanguage: user.targetLanguage,
      level: user.level,
      secondsRemaining: effectiveSeconds,
      planExpiresAt: user.planExpiresAt,
      planActive,
    };
  }),

  /** Set/update language preferences (C3). */
  setLanguage: protectedProcedure
    .input(
      z.object({
        nativeLanguage: z.string().min(1),
        targetLanguage: z.string().min(1),
        level: z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"]),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (input.nativeLanguage === input.targetLanguage) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Native and target languages must be different",
        });
      }

      await ctx.db.user.update({
        where: { id: ctx.user.id },
        data: {
          nativeLanguage: input.nativeLanguage,
          targetLanguage: input.targetLanguage,
          level: input.level,
        },
      });

      return { success: true };
    }),

  /** Dev-only: set secondsRemaining to 10 for paywall testing. */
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
