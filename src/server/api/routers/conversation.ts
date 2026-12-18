import { z } from "zod";
import { TRPCError } from "@trpc/server";

import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc";
import { getEffectiveSeconds } from "~/lib/time";
import { getScenarioBySlug } from "~/lib/scenarios";
import { getStepBySlug, getStepIndex, LEARN_PATH } from "~/lib/learn-path";
import { getLanguageName } from "~/lib/languages";
import { generateOpening } from "~/lib/scoring";
import { captureServerEvent } from "~/lib/posthog-server";
import { endConversation } from "~/server/end-conversation";

export const conversationRouter = createTRPCRouter({
  start: protectedProcedure
    .input(
      z.object({
        mode: z.enum(["LEARN", "PRACTICE"]),
        slug: z.string().min(1),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { user } = ctx;
      const effectiveSeconds = getEffectiveSeconds(user);

      // S3: check balance
      if (effectiveSeconds <= 0) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "OUT_OF_TIME",
        });
      }

      // Ensure language setup
      if (!user.nativeLanguage || !user.targetLanguage) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "LANGUAGE_NOT_SET",
        });
      }

      let prompt: string;

      if (input.mode === "LEARN") {
        const step = getStepBySlug(input.slug);
        if (!step) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Unknown step" });
        }

        // Check step is unlocked
        const stepIdx = getStepIndex(input.slug);
        if (stepIdx > 0) {
          const prevStep = LEARN_PATH[stepIdx - 1]!;
          const prevProgress = await ctx.db.learningProgress.findUnique({
            where: {
              userId_language_stepSlug: {
                userId: user.id,
                language: user.targetLanguage,
                stepSlug: prevStep.slug,
              },
            },
          });
          if (!prevProgress?.completedAt) {
            throw new TRPCError({
              code: "FORBIDDEN",
              message: "STEP_LOCKED",
            });
          }
        }

        prompt = step.tutorPrompt;
      } else {
        const scenario = getScenarioBySlug(input.slug);
        if (!scenario) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Unknown scenario" });
        }
        prompt = scenario.aiRolePrompt;
      }

      // Create conversation
      const conversation = await ctx.db.conversation.create({
        data: {
          userId: user.id,
          mode: input.mode,
          scenario: input.slug,
          language: user.targetLanguage,
          nativeLanguage: user.nativeLanguage,
        },
      });

      // Generate opening line
      const opening = await generateOpening({
        mode: input.mode,
        prompt,
        targetLanguage: getLanguageName(user.targetLanguage),
        nativeLanguage: getLanguageName(user.nativeLanguage),
        level: user.level,
      });

      if (opening) {
        await ctx.db.message.create({
          data: {
            conversationId: conversation.id,
            role: "AGENT",
            content: opening.reply,
            translation: opening.translation,
          },
        });
      }

      await captureServerEvent({
        distinctId: ctx.clerkId,
        event: "conversation_started",
        properties: {
          mode: input.mode,
          scenarioSlug: input.slug,
          language: user.targetLanguage,
        },
      });

      return {
        conversationId: conversation.id,
        opening: opening
          ? {
              reply: opening.reply,
              transliteration: opening.transliteration,
              translation: opening.translation,
              hint: opening.hint ?? null,
            }
          : null,
        secondsRemaining: effectiveSeconds,
      };
    }),

  end: protectedProcedure
    .input(z.object({ conversationId: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const conversation = await ctx.db.conversation.findUnique({
        where: { id: input.conversationId },
      });
      if (!conversation || conversation.userId !== ctx.user.id) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }

      await endConversation(input.conversationId);

      return { success: true };
    }),

  list: protectedProcedure.query(async ({ ctx }) => {
    const conversations = await ctx.db.conversation.findMany({
      where: { userId: ctx.user.id },
      orderBy: { startedAt: "desc" },
      include: {
        feedback: { select: { overallScore: true } },
      },
    });

    return conversations.map((c) => ({
      id: c.id,
      mode: c.mode,
      scenario: c.scenario,
      language: c.language,
      nativeLanguage: c.nativeLanguage,
      status: c.status,
      durationSeconds: c.durationSeconds,
      startedAt: c.startedAt,
      endedAt: c.endedAt,
      overallScore: c.feedback?.overallScore ?? null,
    }));
  }),

  get: protectedProcedure
    .input(z.object({ id: z.string().min(1) }))
    .query(async ({ ctx, input }) => {
      const conversation = await ctx.db.conversation.findUnique({
        where: { id: input.id },
        include: {
          messages: { orderBy: { createdAt: "asc" } },
          feedback: true,
        },
      });

      if (!conversation || conversation.userId !== ctx.user.id) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }

      const previous = await ctx.db.conversation.findFirst({
        where: {
          userId: ctx.user.id,
          id: { not: conversation.id },
          startedAt: { lt: conversation.startedAt },
          feedback: { isNot: null },
        },
        orderBy: { startedAt: "desc" },
        select: {
          feedback: {
            select: {
              fluencyScore: true,
              grammarScore: true,
              clarityScore: true,
              fillerWordCount: true,
            },
          },
        },
      });

      return {
        ...conversation,
        previousFeedback: previous?.feedback ?? null,
      };
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const deleted = await ctx.db.conversation.deleteMany({
        where: { id: input.id, userId: ctx.user.id },
      });
      if (deleted.count === 0) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }

      return { success: true };
    }),
});
