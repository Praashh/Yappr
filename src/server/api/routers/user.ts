import { z } from "zod";
import { TRPCError } from "@trpc/server";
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

  updateProfile: protectedProcedure
    .input(z.object({ firstName: z.string().trim().min(1).max(80) }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db.user.update({
        where: { id: ctx.user.id },
        data: { firstName: input.firstName },
      });
      return { success: true };
    }),

  deleteAllConversations: protectedProcedure.mutation(async ({ ctx }) => {
    await ctx.db.conversation.deleteMany({
      where: { userId: ctx.user.id },
    });
    return { success: true };
  }),

  deleteAccount: protectedProcedure.mutation(async ({ ctx }) => {
    await ctx.db.user.delete({
      where: { id: ctx.user.id },
    });
    return { success: true };
  }),
});
