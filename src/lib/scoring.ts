import "server-only";

import Groq from "groq-sdk";
import { z } from "zod";
import { env } from "~/env";

const groq = new Groq({ apiKey: env.GROQ_API_KEY });
const GROQ_CHAT_MODEL = "openai/gpt-oss-120b";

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

Return STRICT JSON with exactly these fields:
- overallScore (0-100): overall speaking quality in the target language
- fluencyScore (0-100): how smooth and natural the speech was
- grammarScore (0-100): correctness of grammar and sentence structure
- clarityScore (0-100): how clear and easy to understand the message was
- fillerWordCount (integer): total filler words used (um, uh, like, so, basically, literally, actually, you know, I mean, sort of, kind of)
- summary (string): 2-4 short coaching tips as a single paragraph. Write this in ${nativeLanguage} so the learner understands.
- improvedAnswer (string): rewrite the learner's weakest answer in ${targetLanguage} to sound confident and polished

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

      const parsed = feedbackSchema.safeParse(JSON.parse(raw));
      if (parsed.success) return parsed.data;

      console.error("[SCORING] Zod validation failed:", parsed.error.flatten());
    } catch (err) {
      console.error(`[SCORING] Attempt ${attempt + 1} failed:`, err);
    }
  }

  return null;
}

/** Generate the AI's reply for a conversation turn. */
export async function generateReply(opts: {
  mode: "LEARN" | "PRACTICE";
  systemPrompt: string;
  history: { role: "user" | "assistant"; content: string }[];
  targetLanguage: string;
  nativeLanguage: string;
  level: string;
}): Promise<{ reply: string; translation: string } | null> {
  const { mode, systemPrompt, history, targetLanguage, nativeLanguage, level } = opts;

  const fullSystem = `${systemPrompt}

RULES:
- You are speaking in ${targetLanguage} to a ${level.toLowerCase()} learner whose native language is ${nativeLanguage}.
- For ${level.toLowerCase()} learners: use short, simple sentences.
- Gently correct any mistakes the learner makes.
- ${mode === "LEARN" ? "You are a language tutor. Explain concepts in the native language when needed, but practice phrases in the target language." : "Stay in character. Keep the conversation natural and flowing."}
- Return STRICT JSON: { "reply": "<your response in ${targetLanguage}>", "translation": "<translation of your response in ${nativeLanguage}>" }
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

    const parsed = JSON.parse(raw) as { reply?: string; translation?: string };
    if (parsed.reply && parsed.translation) {
      return { reply: parsed.reply, translation: parsed.translation };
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
}): Promise<{ reply: string; translation: string } | null> {
  const { mode, prompt, targetLanguage, nativeLanguage, level } = opts;

  const system = `${prompt}

RULES:
- The learner's native language is ${nativeLanguage}. They are learning ${targetLanguage}. Level: ${level.toLowerCase()}.
- ${mode === "LEARN" ? `Start by briefly explaining the goal of this lesson in ${nativeLanguage}, then teach the first phrase in ${targetLanguage}.` : `Generate your opening line in ${targetLanguage}, as if starting the conversation naturally.`}
- For ${level.toLowerCase()} learners: use short, simple sentences.
- Return STRICT JSON: { "reply": "<your opening in the appropriate language(s)>", "translation": "<translation in ${nativeLanguage}>" }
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

    const parsed = JSON.parse(raw) as { reply?: string; translation?: string };
    if (parsed.reply && parsed.translation) {
      return { reply: parsed.reply, translation: parsed.translation };
    }
    return null;
  } catch (err) {
    console.error("[GENERATE_OPENING] Failed:", err);
    return null;
  }
}
