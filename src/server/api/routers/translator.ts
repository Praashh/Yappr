import { z } from "zod";
import { TRPCError } from "@trpc/server";

import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc";
import { getEffectiveSeconds } from "~/lib/time";
import { TRANSLATOR_RATE } from "~/lib/plans";
import { createParticipantToken, dispatchTranslatorAgent } from "~/lib/livekit";
import { env } from "~/env";

export const translatorRouter = createTRPCRouter({
  start: protectedProcedure
    .input(
      z.object({
        myLanguage: z.string().min(1),
        theirLanguage: z.string().min(1),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { user } = ctx;

      if (input.myLanguage === input.theirLanguage) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Languages must be different",
        });
      }

      // S3: check balance
      const effectiveSeconds = getEffectiveSeconds(user);
      if (effectiveSeconds <= 0) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "OUT_OF_TIME",
        });
      }

      // Create session
      const session = await ctx.db.translationSession.create({
        data: {
          userId: user.id,
          myLanguage: input.myLanguage,
          theirLanguage: input.theirLanguage,
        },
      });

      const roomName = `tr_${session.id}`;
      const maxSeconds = Math.floor(effectiveSeconds / TRANSLATOR_RATE);

      // Create LiveKit token
      const token = await createParticipantToken(
        roomName,
        String(user.id),
        [user.firstName, user.lastName].filter(Boolean).join(" ") || undefined,
      );

      // Dispatch translator agent
      await dispatchTranslatorAgent(roomName, {
        sessionId: session.id,
        myLanguage: input.myLanguage,
        theirLanguage: input.theirLanguage,
        maxSeconds,
      });

      return {
        sessionId: session.id,
        token,
        serverUrl: env.NEXT_PUBLIC_LIVEKIT_URL,
        maxSeconds,
      };
    }),

  end: protectedProcedure
    .input(z.object({ sessionId: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const now = new Date();

      // Idempotent update
      const updated = await ctx.db.translationSession.updateMany({
        where: {
          id: input.sessionId,
          userId: ctx.user.id,
          status: "ACTIVE",
        },
        data: { status: "ENDED", endedAt: now },
      });

      if (updated.count === 0) return { success: true };

      const session = await ctx.db.translationSession.findUnique({
        where: { id: input.sessionId },
        include: { user: true },
      });

      if (!session) return { success: true };

      // Calculate duration
      const durationSeconds = Math.max(
        0,
        Math.floor((now.getTime() - session.startedAt.getTime()) / 1000),
      );

      // Deduct at TRANSLATOR_RATE (1.5×), rounded up
      const secondsToDeduct = Math.min(
        Math.ceil(durationSeconds * TRANSLATOR_RATE),
        session.user.secondsRemaining,
      );

      await ctx.db.$transaction([
        ctx.db.translationSession.update({
          where: { id: input.sessionId },
          data: { durationSeconds },
        }),
        ctx.db.user.update({
          where: { id: session.user.id },
          data: {
            secondsRemaining: Math.max(
              0,
              session.user.secondsRemaining - secondsToDeduct,
            ),
          },
        }),
      ]);

      return { success: true };
    }),

  list: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.translationSession.findMany({
      where: { userId: ctx.user.id },
      orderBy: { startedAt: "desc" },
      select: {
        id: true,
        myLanguage: true,
        theirLanguage: true,
        status: true,
        durationSeconds: true,
        startedAt: true,
      },
    });
  }),

  delete: protectedProcedure
    .input(z.object({ id: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const deleted = await ctx.db.translationSession.deleteMany({
        where: { id: input.id, userId: ctx.user.id },
      });
      if (deleted.count === 0) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }
      return { success: true };
    }),
});
