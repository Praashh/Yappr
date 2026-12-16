import "server-only";

import Groq from "groq-sdk";
import { z } from "zod";
import { env } from "~/env";

const groq = new Groq({ apiKey: env.GROQ_API_KEY });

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

const SYSTEM_PROMPT = `You are an expert speaking coach. Analyse the conversation transcript between a user and an AI agent in the given scenario.

Return STRICT JSON with exactly these fields:
- overallScore (0-100): overall speaking quality
- fluencyScore (0-100): how smooth and natural the speech was
- grammarScore (0-100): correctness of grammar and sentence structure
- clarityScore (0-100): how clear and easy to understand the message was
- fillerWordCount (integer): total filler words used (um, uh, like, so, basically, literally, actually, you know, I mean, sort of, kind of)
- summary (string): 2-4 short coaching tips as a single paragraph
- improvedAnswer (string): rewrite the user's weakest answer to sound confident and polished

Return ONLY the JSON object, no markdown fences or extra text.`;

export async function generateFeedback(
  scenario: string,
  language: string,
  transcript: { role: string; content: string }[],
): Promise<FeedbackResult | null> {
  const userContent = `Scenario: ${scenario}\nLanguage: ${language}\n\nTranscript:\n${transcript.map((m) => `${m.role}: ${m.content}`).join("\n")}`;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const completion = await groq.chat.completions.create({
        model: "llama-3.3-70b-versatile",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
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
