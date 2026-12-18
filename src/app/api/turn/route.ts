import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import Groq from "groq-sdk";
import { db } from "~/server/db";
import { env } from "~/env";
import { getEffectiveSeconds } from "~/lib/time";
import { getScenarioBySlug } from "~/lib/scenarios";
import { getStepBySlug } from "~/lib/learn-path";
import { getLanguageName } from "~/lib/languages";
import { generateReply } from "~/lib/scoring";
import {
  captureServerEvent,
  captureServerException,
} from "~/lib/posthog-server";

const groq = new Groq({ apiKey: env.GROQ_API_KEY });

export async function POST(req: Request) {
  // Auth
  const session = await auth();
  if (!session.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await db.user.findUnique({ where: { clerkId: session.userId } });
  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  // Parse FormData
  const formData = await req.formData();
  const conversationId = formData.get("conversationId") as string;
  const audioFile = formData.get("audio") as File;

  if (!conversationId || !audioFile) {
    return NextResponse.json(
      { error: "conversationId and audio are required" },
      { status: 400 },
    );
  }

  // Load conversation with messages and user
  const conversation = await db.conversation.findUnique({
    where: { id: conversationId },
    include: { messages: { orderBy: { createdAt: "asc" } }, user: true },
  });

  if (!conversation || conversation.userId !== user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (conversation.status !== "ACTIVE") {
    return NextResponse.json({ error: "Conversation ended" }, { status: 400 });
  }

  // Check seconds
  const effectiveSeconds = getEffectiveSeconds(user);
  if (effectiveSeconds <= 0) {
    return NextResponse.json({ error: "OUT_OF_TIME" }, { status: 403 });
  }

  // STT via Groq Whisper
  const sttLanguage =
    conversation.mode === "PRACTICE" ? conversation.language : undefined;

  const sttStart = Date.now();
  let transcription: Awaited<
    ReturnType<typeof groq.audio.transcriptions.create>
  >;
  try {
    transcription = await groq.audio.transcriptions.create({
      file: audioFile,
      model: "whisper-large-v3",
      response_format: "verbose_json",
      ...(sttLanguage === "en"
        ? {
            prompt:
              "Um, uh, like, you know, I mean, so, basically, actually, literally",
          }
        : {}),
      ...(sttLanguage ? { language: sttLanguage } : {}),
    });
  } catch (err) {
    await captureServerException(err, session.userId, {
      route: "/api/turn",
      stage: "stt",
      conversationId,
      mode: conversation.mode,
    });
    return NextResponse.json(
      { error: "Speech transcription failed" },
      { status: 502 },
    );
  }
  const sttLatencyMs = Date.now() - sttStart;

  const transcript = transcription.text ?? "";
  const duration = Math.ceil(
    (transcription as unknown as { duration?: number }).duration ?? 0,
  );

  // Save USER message
  await db.message.create({
    data: {
      conversationId,
      role: "USER",
      content: transcript,
    },
  });

  // Deduct time (from Groq's duration, not browser timer)
  const secondsToDeduct = Math.min(duration, user.secondsRemaining);
  const newBalance = Math.max(0, user.secondsRemaining - secondsToDeduct);
  await db.user.update({
    where: { id: user.id },
    data: { secondsRemaining: newBalance },
  });

  // Check if out of time after deduction
  if (newBalance <= 0) {
    return NextResponse.json({
      transcript,
      outOfTime: true,
      secondsRemaining: 0,
    });
  }

  // Build chat history for Groq reply
  const allMessages = [
    ...conversation.messages,
    { role: "USER" as const, content: transcript },
  ];
  const history = allMessages.map((m) => ({
    role: (m.role === "USER" ? "user" : "assistant") as "user" | "assistant",
    content: m.content,
  }));

  // Get the system prompt & goals
  let systemPrompt: string;
  let scenarioGoals: string[] | undefined;
  if (conversation.mode === "LEARN") {
    const step = getStepBySlug(conversation.scenario);
    systemPrompt = step?.tutorPrompt ?? "You are a language tutor.";
  } else {
    const scenario = getScenarioBySlug(conversation.scenario);
    systemPrompt = scenario?.aiRolePrompt ?? "You are a conversation partner.";
    scenarioGoals = scenario?.goals;
  }

  const llmStart = Date.now();
  let reply: Awaited<ReturnType<typeof generateReply>>;
  try {
    reply = await generateReply({
      mode: conversation.mode,
      systemPrompt,
      history,
      targetLanguage: getLanguageName(conversation.language),
      nativeLanguage: getLanguageName(conversation.nativeLanguage),
      level: conversation.user.level,
      goals: scenarioGoals,
    });
  } catch (err) {
    await captureServerException(err, session.userId, {
      route: "/api/turn",
      stage: "llm",
      conversationId,
      mode: conversation.mode,
    });
    return NextResponse.json(
      { error: "Reply generation failed" },
      { status: 502 },
    );
  }
  const llmLatencyMs = Date.now() - llmStart;

  if (!reply) {
    return NextResponse.json({
      transcript,
      reply: null,
      translation: null,
      secondsRemaining: newBalance,
    });
  }

  // Save AGENT message
  await db.message.create({
    data: {
      conversationId,
      role: "AGENT",
      content: reply.reply,
      translation: reply.translation,
    },
  });

  await captureServerEvent({
    distinctId: session.userId,
    event: "turn_completed",
    properties: {
      mode: conversation.mode,
      language: conversation.language,
      sttLatencyMs,
      llmLatencyMs,
      audioDurationSeconds: duration,
    },
  });

  return NextResponse.json({
    transcript,
    reply: reply.reply,
    transliteration: reply.transliteration,
    translation: reply.translation,
    userTranslation: reply.userTranslation,
    userTransliteration: reply.userTransliteration,
    better: reply.better ?? null,
    betterTransliteration: reply.betterTransliteration ?? null,
    hint: reply.hint ?? null,
    goalsCompleted: reply.goalsCompleted ?? [],
    secondsRemaining: newBalance,
  });
}
