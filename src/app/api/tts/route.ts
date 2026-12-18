import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { z } from "zod";
import { env } from "~/env";
import { captureServerException } from "~/lib/posthog-server";

const ttsRequestSchema = z.object({
  text: z.string().min(1).max(2000),
  language: z.string().min(2).max(10).default("en"),
});

// Multilingual fallback voice (Jacqueline) if a native voice lookup isn't available
const MULTILINGUAL_FALLBACK_VOICE_ID = "9626c31c-bec5-4cca-baa8-f8ba9e84c8bc";

// Verified native Cartesia library voices per language
const DEFAULT_VOICE_BY_LANGUAGE: Record<string, string> = {
  en: "9626c31c-bec5-4cca-baa8-f8ba9e84c8bc", // Jacqueline (English)
  es: "db832ebd-3cb6-42e7-9d47-912b425adbaa", // Young Spanish-speaking Woman
  fr: "0418348a-0ca2-4e90-9986-800fb8b3bbc0", // Stern French Man
  de: "db229dfe-f5de-4be4-91fd-7b077c158578", // German Storyteller Man
  pt: "6a16c1f4-462b-44de-998d-ccdaa4125a0a", // Friendly Brazilian Man
};

const SUPPORTED_CARTESIA_LANGUAGES = new Set([
  "en",
  "hi",
  "bn",
  "mr",
  "ta",
  "te",
  "gu",
  "kn",
  "ml",
  "pa",
  "ur",
  "es",
  "fr",
  "de",
  "ja",
  "pt",
  "ar",
]);

interface CartesiaVoice {
  id: string;
  name?: string;
  language?: string;
}

// In-memory cache of resolved native voice IDs per language
const resolvedVoiceCache = new Map<string, string>();
let voicesCatalogFetched = false;

async function resolveVoiceForLanguage(
  langCode: string,
  apiKey: string,
): Promise<string> {
  if (env.CARTESIA_VOICE_ID) return env.CARTESIA_VOICE_ID;

  const cached = resolvedVoiceCache.get(langCode);
  if (cached) return cached;

  // Fetch Cartesia's live voice catalog once to find native voices for languages like hi, ja, ar
  if (!voicesCatalogFetched) {
    voicesCatalogFetched = true;
    try {
      const res = await fetch("https://api.cartesia.ai/voices?limit=100", {
        headers: {
          "X-API-Key": apiKey,
          "Cartesia-Version": "2025-04-16",
        },
      });
      if (res.ok) {
        const json = (await res.json()) as
          | CartesiaVoice[]
          | { data?: CartesiaVoice[] };
        const voices = Array.isArray(json) ? json : (json.data ?? []);
        for (const voice of voices) {
          const vLang = voice.language?.split("-")[0]?.toLowerCase();
          if (
            vLang &&
            SUPPORTED_CARTESIA_LANGUAGES.has(vLang) &&
            !resolvedVoiceCache.has(vLang)
          ) {
            // Prefer our curated default if we have one for that language, else take the first native voice
            resolvedVoiceCache.set(
              vLang,
              DEFAULT_VOICE_BY_LANGUAGE[vLang] ?? voice.id,
            );
          }
        }
      }
    } catch (err) {
      console.warn("[CARTESIA_TTS] Could not fetch voices catalog:", err);
    }
  }

  return (
    resolvedVoiceCache.get(langCode) ??
    DEFAULT_VOICE_BY_LANGUAGE[langCode] ??
    MULTILINGUAL_FALLBACK_VOICE_ID
  );
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!env.CARTESIA_API_KEY) {
    return NextResponse.json(
      { error: "CARTESIA_API_KEY_NOT_SET" },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = ttsRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request payload" },
      { status: 400 },
    );
  }

  const { text, language } = parsed.data;
  const langCode = language.split("-")[0]?.toLowerCase() ?? "en";
  const cartesiaLang = SUPPORTED_CARTESIA_LANGUAGES.has(langCode)
    ? langCode
    : "en";

  const voiceId = await resolveVoiceForLanguage(
    cartesiaLang,
    env.CARTESIA_API_KEY,
  );

  try {
    const response = await fetch("https://api.cartesia.ai/tts/bytes", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-Key": env.CARTESIA_API_KEY,
        "Cartesia-Version": "2025-04-16",
      },
      body: JSON.stringify({
        model_id: "sonic-3",
        transcript: text,
        voice: {
          mode: "id",
          id: voiceId,
        },
        language: cartesiaLang,
        output_format: {
          container: "mp3",
          bit_rate: 128000,
          sample_rate: 44100,
        },
      }),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      console.error("[CARTESIA_TTS] API error:", response.status, errText);
      await captureServerException(
        new Error(`Cartesia TTS failed with status ${response.status}`),
        session.userId,
        {
          route: "/api/tts",
          status: response.status,
          language: cartesiaLang,
        },
      );
      return NextResponse.json(
        { error: "TTS synthesis failed" },
        { status: 502 },
      );
    }

    const audioBuffer = await response.arrayBuffer();
    return new NextResponse(audioBuffer, {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Content-Length": audioBuffer.byteLength.toString(),
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (err) {
    console.error("[CARTESIA_TTS] Request failed:", err);
    await captureServerException(err, session.userId, {
      route: "/api/tts",
      language: cartesiaLang,
    });
    return NextResponse.json(
      { error: "TTS request failed" },
      { status: 500 },
    );
  }
}
