import "server-only";

import { db } from "~/server/db";
import { generateFeedback } from "~/lib/scoring";
import { getScenarioBySlug } from "~/lib/scenarios";

/**
 * Ends a conversation idempotently.
 * - Flips status from ACTIVE → ENDED (if already ENDED, returns early).
 * - Calculates duration, deducts seconds from the user.
 * - Generates feedback via Groq (skipped if < 2 user messages).
 */
export async function endConversation(conversationId: string) {
  const now = new Date();

  // Idempotent status flip
  const updated = await db.conversation.updateMany({
    where: { id: conversationId, status: "ACTIVE" },
    data: { status: "ENDED", endedAt: now },
  });

  if (updated.count === 0) {
    // Already ended or doesn't exist
    return;
  }

  const conversation = await db.conversation.findUnique({
    where: { id: conversationId },
    include: {
      messages: { orderBy: { createdAt: "asc" } },
      user: true,
    },
  });

  if (!conversation) return;

  // Calculate duration, capped at the user's remaining seconds
  const rawDuration = Math.floor(
    (now.getTime() - conversation.startedAt.getTime()) / 1000,
  );
  const durationSeconds = Math.min(
    Math.max(0, rawDuration),
    conversation.user.secondsRemaining,
  );

  // Deduct time from user, never going below 0
  await db.$transaction([
    db.conversation.update({
      where: { id: conversationId },
      data: { durationSeconds },
    }),
    db.user.update({
      where: { id: conversation.user.id },
      data: {
        secondsRemaining: Math.max(
          0,
          conversation.user.secondsRemaining - durationSeconds,
        ),
      },
    }),
  ]);

  // Skip feedback if fewer than 2 user messages
  const userMessages = conversation.messages.filter((m) => m.role === "USER");
  if (userMessages.length < 2) {
    console.log(
      `[END_CONVERSATION] Skipping feedback for ${conversationId}: only ${userMessages.length} user message(s)`,
    );
    return;
  }

  // Generate feedback (non-blocking — ending must never fail because of feedback)
  try {
    const scenario = getScenarioBySlug(conversation.scenario);
    const scenarioTitle = scenario?.title ?? conversation.scenario;

    const feedback = await generateFeedback(
      scenarioTitle,
      conversation.language,
      conversation.messages.map((m) => ({
        role: m.role,
        content: m.content,
      })),
    );

    if (feedback) {
      await db.feedback.create({
        data: {
          conversationId,
          ...feedback,
        },
      });
    } else {
      console.error(
        `[END_CONVERSATION] Failed to generate feedback for ${conversationId}`,
      );
    }
  } catch (err) {
    console.error(
      `[END_CONVERSATION] Feedback generation error for ${conversationId}:`,
      err,
    );
  }
}
