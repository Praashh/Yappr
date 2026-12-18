import "server-only";

import Groq from "groq-sdk";
import { z } from "zod";
import { env } from "~/env";

const groq = new Groq({ apiKey: env.GROQ_API_KEY });
const GROQ_CHAT_MODEL = "openai/gpt-oss-120b";

const rawFeedbackSchema = z.object({
  overallScore: z.number().int().min(0).max(100),
  fluencyScore: z.number().int().min(0).max(100),
  grammarScore: z.number().int().min(0).max(100),
  clarityScore: z.number().int().min(0).max(100),
  fillerWordCount: z.number().int().min(0),
  headline: z.string().min(1).optional(),
  summary: z.string().min(1),
  improvedAnswer: z.string().min(1).optional(),
  improvements: z
    .array(
      z.object({
        youSaid: z.string().min(1),
        youSaidTransliteration: z.string().optional(),
        youSaidTranslation: z.string().optional(),
        better: z.string().min(1),
        betterTransliteration: z.string().optional(),
        betterTranslation: z.string().optional(),
        reason: z.string().min(1),
      }),
    )
    .optional(),
  wins: z
    .array(
      z.object({
        phrase: z.string().min(1),
        note: z.string().min(1),
      }),
    )
    .optional(),
});

export const feedbackSchema = z.object({
  overallScore: z.number().int().min(0).max(100),
  fluencyScore: z.number().int().min(0).max(100),
  grammarScore: z.number().int().min(0).max(100),
  clarityScore: z.number().int().min(0).max(100),
  fillerWordCount: z.number().int().min(0),
  summary: z.string().min(1),
  improvedAnswer: z.string().min(1),
});

export type FeedbackResult = z.infer<typeof feedbackSchema>;

function buildSystemPrompt(nativeLanguage: string, targetLanguage: string) {
  return `You are an expert language-learning speaking coach. Analyse the conversation transcript between a learner and an AI tutor.

The learner's native language is ${nativeLanguage}. They are learning ${targetLanguage}.

Return STRICT JSON with these fields:
- overallScore (0-100): overall speaking quality in the target language
- fluencyScore (0-100): how smooth and natural the speech was
- grammarScore (0-100): correctness of grammar and sentence structure
- clarityScore (0-100): how clear and easy to understand the message was
- fillerWordCount (integer): total filler words used (um, uh, like, so, basically, literally, actually, you know, I mean, sort of, kind of)
- headline (string): short, encouraging 3-6 word headline in ${nativeLanguage} (e.g., "You got where you were going" or "Great start ordering coffee")
- summary (string): 1-2 short, encouraging sentences in ${nativeLanguage} summarizing how they did and what to tweak.
- improvements (array of 1 to 2 objects): specific lines the learner said that can be improved, each with:
  - youSaid: exact phrase the learner said (in ${targetLanguage})
  - youSaidTransliteration: romanized pronunciation (empty string if ${targetLanguage} uses Latin alphabet)
  - youSaidTranslation: ${nativeLanguage} translation
  - better: a more natural/polite phrasing in ${targetLanguage}
  - betterTransliteration: romanized pronunciation (empty string if Latin alphabet)
  - betterTranslation: ${nativeLanguage} translation
  - reason: 1 short sentence in ${nativeLanguage} explaining why the better phrasing works
- wins (array of 1 to 2 objects): things the learner did well, each with:
  - phrase: a good phrase or word the learner used in ${targetLanguage}
  - note: 1 short encouraging sentence in ${nativeLanguage} praising what they did well

Return ONLY the JSON object, no markdown fences or extra text.`;
}

export async function generateFeedback(
  scenario: string,
  targetLanguage: string,
  nativeLanguage: string,
  transcript: { role: string; content: string }[],
): Promise<FeedbackResult | null> {
  const systemPrompt = buildSystemPrompt(nativeLanguage, targetLanguage);
  const userContent = `Scenario: ${scenario}\nTarget language: ${targetLanguage}\nNative language: ${nativeLanguage}\n\nTranscript:\n${transcript.map((m) => `${m.role}: ${m.content}`).join("\n")}`;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const completion = await groq.chat.completions.create({
        model: GROQ_CHAT_MODEL,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userContent },
        ],
        response_format: { type: "json_object" },
        temperature: 0.3,
      });

      const raw = completion.choices[0]?.message?.content;
      if (!raw) continue;

      const parsed = rawFeedbackSchema.safeParse(JSON.parse(raw));
      if (parsed.success) {
        const d = parsed.data;
        const structuredImproved =
          d.improvements || d.wins || d.headline
            ? JSON.stringify({
                headline: d.headline,
                improvements: d.improvements ?? [],
                wins: d.wins ?? [],
              })
            : (d.improvedAnswer ?? "Keep practising!");

        return {
          overallScore: d.overallScore,
          fluencyScore: d.fluencyScore,
          grammarScore: d.grammarScore,
          clarityScore: d.clarityScore,
          fillerWordCount: d.fillerWordCount,
          summary: d.summary,
          improvedAnswer: structuredImproved,
        };
      }

      console.error("[SCORING] Zod validation failed:", parsed.error.flatten());
    } catch (err) {
      console.error(`[SCORING] Attempt ${attempt + 1} failed:`, err);
    }
  }

  return null;
}

export interface ReplyHint {
  text: string;
  transliteration?: string;
  translation: string;
}

export interface GeneratedReply {
  reply: string;
  transliteration?: string;
  translation: string;
  userTranslation?: string;
  userTransliteration?: string;
  better?: string | null;
  betterTransliteration?: string | null;
  hint?: ReplyHint | null;
  goalsCompleted?: number[];
}

export interface GeneratedOpening {
  reply: string;
  transliteration?: string;
  translation: string;
  hint?: ReplyHint | null;
}

/** Generate the AI's reply for a conversation turn. */
export async function generateReply(opts: {
  mode: "LEARN" | "PRACTICE";
  systemPrompt: string;
  history: { role: "user" | "assistant"; content: string }[];
  targetLanguage: string;
  nativeLanguage: string;
  level: string;
  goals?: string[];
}): Promise<GeneratedReply | null> {
  const { mode, systemPrompt, history, targetLanguage, nativeLanguage, level, goals } = opts;

  const practiceExtras =
    mode === "PRACTICE"
      ? `
- Also include in the JSON:
  - "transliteration": romanized pronunciation of "reply" (empty string if ${targetLanguage} already uses the Latin alphabet)
  - "userTranslation": translation of the learner's latest message into ${nativeLanguage}
  - "userTransliteration": romanized pronunciation of the learner's latest message (empty string if Latin alphabet)
  - "better": if the learner's latest message could sound more natural or polite in ${targetLanguage}, provide a short improved phrasing in ${targetLanguage}; otherwise null
  - "betterTransliteration": romanized pronunciation of "better" (or null)
  - "hint": { "text": "<a natural next reply the learner could say in ${targetLanguage}>", "transliteration": "<romanized pronunciation or empty string>", "translation": "<${nativeLanguage} translation>" }
  ${goals && goals.length > 0 ? `- "goalsCompleted": array of 0-based indices from [${goals.map((g, idx) => `${idx}: "${g}"`).join(", ")}] that the learner has accomplished across the conversation so far.` : `- "goalsCompleted": []`}`
      : "";

  const fullSystem =
    mode === "LEARN"
      ? `${systemPrompt}

RULES:
- You are a language tutor teaching ${targetLanguage} to a ${level.toLowerCase()} learner whose native language is ${nativeLanguage}.
- Teach, explain concepts, give instructions, and praise or gently correct the learner in ${nativeLanguage}. Write only the phrases being taught or practiced in ${targetLanguage}.
- For ${level.toLowerCase()} learners: use short, simple sentences.
- Return STRICT JSON: { "reply": "<your tutoring response in ${nativeLanguage}, with target phrases in ${targetLanguage}>", "translation": "<full ${nativeLanguage} translation of your response>" }
- Return ONLY the JSON object, no markdown fences or extra text.`
      : `${systemPrompt}

RULES:
- You are speaking in ${targetLanguage} to a ${level.toLowerCase()} learner whose native language is ${nativeLanguage}.
- For ${level.toLowerCase()} learners: use short, simple sentences.
- Gently correct any mistakes the learner makes.
- Stay in character. Keep the conversation natural and flowing.
- Return STRICT JSON: { "reply": "<your response in ${targetLanguage}>", "translation": "<translation of your response in ${nativeLanguage}>", "transliteration": "...", "userTranslation": "...", "userTransliteration": "...", "better": null, "betterTransliteration": null, "hint": { "text": "...", "transliteration": "...", "translation": "..." }, "goalsCompleted": [] }${practiceExtras}
- Return ONLY the JSON object, no markdown fences or extra text.`;

  try {
    const completion = await groq.chat.completions.create({
      model: GROQ_CHAT_MODEL,
      messages: [
        { role: "system", content: fullSystem },
        ...history,
      ],
      response_format: { type: "json_object" },
      temperature: 0.7,
    });

    const raw = completion.choices[0]?.message?.content;
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<GeneratedReply>;
    if (parsed.reply && parsed.translation) {
      return {
        reply: parsed.reply,
        transliteration: parsed.transliteration,
        translation: parsed.translation,
        userTranslation: parsed.userTranslation,
        userTransliteration: parsed.userTransliteration,
        better: parsed.better ?? null,
        betterTransliteration: parsed.betterTransliteration ?? null,
        hint: parsed.hint ?? null,
        goalsCompleted: Array.isArray(parsed.goalsCompleted)
          ? parsed.goalsCompleted
          : [],
      };
    }
    return null;
  } catch (err) {
    console.error("[GENERATE_REPLY] Failed:", err);
    return null;
  }
}

/** Generate the opening line for a conversation. */
export async function generateOpening(opts: {
  mode: "LEARN" | "PRACTICE";
  prompt: string;
  targetLanguage: string;
  nativeLanguage: string;
  level: string;
}): Promise<GeneratedOpening | null> {
  const { mode, prompt, targetLanguage, nativeLanguage, level } = opts;

  const practiceExtras =
    mode === "PRACTICE"
      ? `
- Also include:
  - "transliteration": romanized pronunciation of "reply" (empty string if ${targetLanguage} uses the Latin alphabet)
  - "hint": { "text": "<a simple, natural first reply the learner could say in ${targetLanguage}>", "transliteration": "<romanized pronunciation or empty string>", "translation": "<${nativeLanguage} translation>" }`
      : "";

  const system = `${prompt}

RULES:
- The learner's native language is ${nativeLanguage}. They are learning ${targetLanguage}. Level: ${level.toLowerCase()}.
- ${mode === "LEARN" ? `Start by briefly explaining the goal of this lesson in ${nativeLanguage}, then teach the first phrase in ${targetLanguage}. Keep all explanations and instructions in ${nativeLanguage}, and only write the phrase(s) to practice in ${targetLanguage}.` : `Generate your opening line in ${targetLanguage}, as if starting the conversation naturally.`}
- For ${level.toLowerCase()} learners: use short, simple sentences.
- Return STRICT JSON: { "reply": "${mode === "LEARN" ? `<your opening in ${nativeLanguage}, with the target phrase(s) in ${targetLanguage}>` : `<your opening in ${targetLanguage}>`}", "translation": "<full ${nativeLanguage} translation>"${mode === "PRACTICE" ? ', "transliteration": "...", "hint": { "text": "...", "transliteration": "...", "translation": "..." }' : ""} }${practiceExtras}
- Return ONLY the JSON object, no markdown fences or extra text.`;

  try {
    const completion = await groq.chat.completions.create({
      model: GROQ_CHAT_MODEL,
      messages: [{ role: "system", content: system }],
      response_format: { type: "json_object" },
      temperature: 0.7,
    });

    const raw = completion.choices[0]?.message?.content;
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<GeneratedOpening>;
    if (parsed.reply && parsed.translation) {
      return {
        reply: parsed.reply,
        transliteration: parsed.transliteration,
        translation: parsed.translation,
        hint: parsed.hint ?? null,
      };
    }
    return null;
  } catch (err) {
    console.error("[GENERATE_OPENING] Failed:", err);
    return null;
  }
}
