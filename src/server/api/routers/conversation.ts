import { z } from "zod";
import { TRPCError } from "@trpc/server";

import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc";
import { getEffectiveSeconds } from "~/lib/time";
import { getScenarioBySlug } from "~/lib/scenarios";
import { createParticipantToken, dispatchAgent } from "~/lib/livekit";
import { endConversation } from "~/server/end-conversation";
import { env } from "~/env";

export const conversationRouter = createTRPCRouter({
  start: protectedProcedure
    .input(z.object({ scenario: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const { user } = ctx;
      const effectiveSeconds = getEffectiveSeconds(user);

      if (effectiveSeconds <= 0) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "OUT_OF_TIME",
        });
      }

      const scenarioData = getScenarioBySlug(input.scenario);
      if (!scenarioData) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Unknown scenario",
        });
      }

      const conversation = await ctx.db.conversation.create({
        data: {
          userId: user.id,
          scenario: input.scenario,
          language: scenarioData.language,
        },
      });

      const roomName = `conv_${conversation.id}`;

      const token = await createParticipantToken(
        roomName,
        String(user.id),
        [user.firstName, user.lastName].filter(Boolean).join(" ") || undefined,
      );

      await dispatchAgent(roomName, {
        conversationId: conversation.id,
        scenario: input.scenario,
        language: scenarioData.language,
        agentPrompt: scenarioData.agentPrompt,
        openingLine: scenarioData.openingLine,
        maxSeconds: effectiveSeconds,
      });

      return {
        conversationId: conversation.id,
        roomName,
        token,
        serverUrl: env.NEXT_PUBLIC_LIVEKIT_URL,
        maxSeconds: effectiveSeconds,
      };
    }),

  end: protectedProcedure
    .input(z.object({ conversationId: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      // Verify ownership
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
      scenario: c.scenario,
      language: c.language,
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

      return conversation;
    }),
});
