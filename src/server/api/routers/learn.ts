import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc";

export const learnRouter = createTRPCRouter({
  /** Get all learning progress for the user's current target language. */
  progress: protectedProcedure.query(async ({ ctx }) => {
    const { user } = ctx;
    if (!user.targetLanguage) return [];

    return ctx.db.learningProgress.findMany({
      where: {
        userId: user.id,
        language: user.targetLanguage,
      },
      orderBy: { stepSlug: "asc" },
    });
  }),
});
