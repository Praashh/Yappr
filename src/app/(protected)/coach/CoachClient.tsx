"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { api } from "~/trpc/react";
import { Paywall } from "~/components/Paywall";
import type { PaywallReason } from "~/components/Paywall";
import { LEARN_PATH, getStepBySlug } from "~/lib/learn-path";
import { getLanguageName, getVoice } from "~/lib/languages";
import { getLanguageUI, useLanguageFonts } from "~/lib/language-ui";
import { PracticeIllustration } from "~/components/coach/PracticeIllustrations";
import { MobileNav } from "~/components/ui/MobileNav";
import type { ReplyHint } from "~/lib/scoring";

type Tab = "learn" | "practice";

const WAVE_BARS = [
  { h: 10, d: "0.00s" },
  { h: 18, d: "-0.13s" },
  { h: 28, d: "-0.26s" },
  { h: 20, d: "-0.39s" },
  { h: 30, d: "-0.52s" },
  { h: 14, d: "-0.65s" },
  { h: 24, d: "-0.78s" },
  { h: 12, d: "-0.91s" },
  { h: 26, d: "-1.04s" },
  { h: 16, d: "-1.17s" },
];

const SAMPLE_PHRASES: Record<string, [string, string, string][]> = {
  "greetings-goodbyes": [
    ["नमस्ते", "Namaste", "hello or goodbye"],
    ["धन्यवाद", "Dhanyavaad", "thank you"],
    ["फिर मिलेंगे", "Phir milenge", "see you again"],
  ],
  "introducing-yourself": [
    ["मेरा नाम माया है", "Mera naam Maya hai", "my name is Maya"],
    ["मैं दिल्ली से हूँ", "Main Dilli se hoon", "I’m from Delhi"],
    ["आप क्या करते हैं?", "Aap kya karte hain?", "what do you do?"],
  ],
  "numbers-prices": [
    ["एक, दो, तीन", "Ek, do, teen", "one, two, three"],
    ["यह कितने का है?", "Yah kitne ka hai?", "how much is this?"],
    ["पचास रुपये", "Pachaas rupaye", "fifty rupees"],
  ],
  "asking-simple-questions": [
    ["कहाँ?", "Kahaan?", "where?"],
    ["यह क्या है?", "Yah kya hai?", "what is this?"],
    ["आप कैसे हैं?", "Aap kaise hain?", "how are you?"],
  ],
  "days-time-dates": [
    ["आज सोमवार है", "Aaj Somvaar hai", "today is Monday"],
    ["कितने बजे हैं?", "Kitne baje hain?", "what time is it?"],
    ["कल मिलते हैं", "Kal milte hain", "see you tomorrow"],
  ],
  "food-drinks": [
    ["एक चाय दीजिए", "Ek chai dijiye", "one tea, please"],
    ["पानी", "Paani", "water"],
    ["मुझे यह पसंद है", "Mujhe yah pasand hai", "I like this"],
  ],
  "directions-places": [
    ["स्टेशन कहाँ है?", "Station kahaan hai?", "where is the station?"],
    ["सीधे जाइए", "Seedhe jaiye", "go straight"],
    ["बाएँ मुड़िए", "Baayen mudiye", "turn left"],
  ],
  shopping: [
    ["मुझे यह चाहिए", "Mujhe yah chahiye", "I want this"],
    ["थोड़ा कम कीजिए", "Thoda kam kijiye", "please lower it a little"],
    ["और दिखाइए", "Aur dikhaiye", "show me more"],
  ],
};

function MicIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="9" y="2.5" width="6" height="12" rx="3" />
      <path d="M5 11.5a7 7 0 0 0 14 0M12 18.5v3" />
    </svg>
  );
}

function WaveBars({ color = "bg-lip" }: { color?: string }) {
  return (
    <div aria-hidden="true" className="flex h-7 items-center gap-[4px]">
      {WAVE_BARS.map((bar, idx) => (
        <span
          key={idx}
          className={`bar w-[4px] rounded-[2px] ${color}`}
          style={{ height: bar.h, animationDelay: bar.d }}
        />
      ))}
    </div>
  );
}

function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export default function CoachPage() {
  return (
    <Suspense>
      <CoachContent />
    </Suspense>
  );
}

function CoachContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab: Tab =
    searchParams.get("tab") === "practice" ? "practice" : "learn";

  const [tab, setTab] = useState<Tab>(initialTab);
  const [sel, setSel] = useState<number>(0);
  const [selInitialized, setSelInitialized] = useState(false);
  const [selectedScenarioIdx, setSelectedScenarioIdx] = useState<number>(0);

  const [paywallReason, setPaywallReason] = useState<PaywallReason | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<
    {
      role: "USER" | "AGENT";
      content: string;
      transliteration?: string;
      translation?: string;
      better?: string | null;
      betterTransliteration?: string | null;
    }[]
  >([]);
  const [currentHint, setCurrentHint] = useState<ReplyHint | null>(null);
  const [completedGoals, setCompletedGoals] = useState<number[]>([]);
  const [showEnglish, setShowEnglish] = useState(true);
  const [practiceCompleted, setPracticeCompleted] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [isSending, setIsSending] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [showLowBanner, setShowLowBanner] = useState(false);
  const [showTranslation, setShowTranslation] = useState<Record<number, boolean>>(
    {},
  );
  const [micError, setMicError] = useState<string | null>(null);
  const [activeMeta, setActiveMeta] = useState<{
    mode: "LEARN" | "PRACTICE";
    slug: string;
    title: string;
    guide: string;
    goals: string[];
  } | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const recTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const ttsCacheRef = useRef<Map<string, string>>(new Map());
  const transcriptEndRef = useRef<HTMLDivElement>(null);
  const detailRef = useRef<HTMLElement>(null);

  const userQuery = api.user.me.useQuery();
  const scenariosQuery = api.scenario.list.useQuery();
  const progressQuery = api.learn.progress.useQuery();
  const user = userQuery.data;
  const scenarios = scenariosQuery.data ?? [];
  const progress = progressQuery.data ?? [];

  useLanguageFonts([user?.targetLanguage, "hi"]);

  const startMutation = api.conversation.start.useMutation();
  const endMutation = api.conversation.end.useMutation();
  const utils = api.useUtils();

  // Initialize selected lesson to first unfinished lesson once progress loads
  useEffect(() => {
    if (selInitialized || progressQuery.isLoading) return;
    const completed = new Set(
      progress.filter((p) => p.completedAt).map((p) => p.stepSlug),
    );
    const firstOpen = LEARN_PATH.findIndex((s) => !completed.has(s.slug));
    setSel(firstOpen === -1 ? LEARN_PATH.length - 1 : firstOpen);
    setSelInitialized(true);
  }, [progress, progressQuery.isLoading, selInitialized]);

  // Auto-scroll
  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Low balance banner
  useEffect(() => {
    if (secondsLeft > 0 && secondsLeft <= 60) setShowLowBanner(true);
  }, [secondsLeft]);

  function isStepUnlocked(idx: number): boolean {
    if (idx === 0) return true;
    const prevSlug = LEARN_PATH[idx - 1]!.slug;
    return progress.some((p) => p.stepSlug === prevSlug && p.completedAt);
  }

  function isStepCompleted(slug: string): boolean {
    return progress.some((p) => p.stepSlug === slug && p.completedAt);
  }

  // Start a conversation
  async function handleStart(mode: "LEARN" | "PRACTICE", slug: string) {
    if (!user) return;
    if (user.secondsRemaining <= 0 || !user.planActive) {
      setPaywallReason(user.planActive ? "out_of_minutes" : "plan_expired");
      return;
    }

    try {
      const result = await startMutation.mutateAsync({ mode, slug });
      const step = mode === "LEARN" ? getStepBySlug(slug) : null;
      const scenario =
        mode === "PRACTICE" ? scenarios.find((s) => s.slug === slug) : null;
      setActiveMeta({
        mode,
        slug,
        title: step?.title ?? scenario?.title ?? slug.replace(/-/g, " "),
        guide:
          step?.goal ??
          scenario?.description ??
          "Listen to Yappr and reply out loud.",
        goals: scenario?.goals ?? [],
      });
      setPracticeCompleted(false);
      setCompletedGoals([]);
      setCurrentHint(result.opening?.hint ?? null);
      setConversationId(result.conversationId);
      setSecondsLeft(result.secondsRemaining);
      setMessages(
        result.opening
          ? [
              {
                role: "AGENT",
                content: result.opening.reply,
                transliteration: result.opening.transliteration,
                translation: result.opening.translation,
              },
            ]
          : [],
      );
      const speechLang =
        mode === "LEARN"
          ? (user.nativeLanguage ?? user.targetLanguage)
          : user.targetLanguage;
      if (result.opening && speechLang) {
        speakText(result.opening.reply, speechLang);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes("OUT_OF_TIME")) {
        setPaywallReason("trial_ended");
      } else if (msg.includes("LANGUAGE_NOT_SET")) {
        router.push("/onboarding");
      }
    }
  }

  const stopSpeaking = useCallback(() => {
    ttsAbortRef.current?.abort();
    ttsAbortRef.current = null;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, []);

  function fallbackBrowserSpeech(text: string, langCode: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setIsSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = getVoice(langCode);
    utter.rate = 0.92;
    setIsSpeaking(true);
    utter.onend = () => setIsSpeaking(false);
    utter.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utter);
  }

  async function speakText(text: string, langCode: string) {
    if (typeof window === "undefined" || !text.trim()) return;
    stopSpeaking();

    const cacheKey = `${langCode}:${text}`;
    const playAudioUrl = (url: string) => {
      const audio = new Audio(url);
      audioRef.current = audio;
      setIsSpeaking(true);
      audio.onended = () => {
        if (audioRef.current === audio) audioRef.current = null;
        setIsSpeaking(false);
      };
      audio.onerror = () => {
        if (audioRef.current === audio) audioRef.current = null;
        setIsSpeaking(false);
      };
      audio.play().catch(() => {
        if (audioRef.current === audio) audioRef.current = null;
        setIsSpeaking(false);
      });
    };

    const cachedUrl = ttsCacheRef.current.get(cacheKey);
    if (cachedUrl) {
      playAudioUrl(cachedUrl);
      return;
    }

    const controller = new AbortController();
    ttsAbortRef.current = controller;
    setIsSpeaking(true);

    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, language: langCode }),
        signal: controller.signal,
      });

      if (!res.ok) {
        if (!controller.signal.aborted) {
          fallbackBrowserSpeech(text, langCode);
        }
        return;
      }

      const blob = await res.blob();
      if (controller.signal.aborted) return;

      const objectUrl = URL.createObjectURL(blob);
      ttsCacheRef.current.set(cacheKey, objectUrl);
      playAudioUrl(objectUrl);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      fallbackBrowserSpeech(text, langCode);
    }
  }

  async function startRecording() {
    setMicError(null);
    stopSpeaking();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.start(250);
      setIsRecording(true);
      setRecordingTime(0);

      recTimerRef.current = setInterval(() => {
        setRecordingTime((prev) => {
          if (prev >= 119) {
            stopRecording();
            return 120;
          }
          return prev + 1;
        });
      }, 1000);
    } catch {
      setMicError(
        "Microphone access is blocked. Allow mic permission in your browser to record your voice.",
      );
    }
  }

  const stopRecording = useCallback(() => {
    if (recTimerRef.current) {
      clearInterval(recTimerRef.current);
      recTimerRef.current = null;
    }
    setIsRecording(false);

    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.stop();
      recorder.onstop = async () => {
        streamRef.current?.getTracks().forEach((t) => t.stop());
        streamRef.current = null;

        if (chunksRef.current.length === 0 || !conversationId) return;

        const mimeType = recorder.mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: mimeType });
        await sendAudio(blob);
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId]);

  async function sendAudio(blob: Blob) {
    if (!conversationId) return;
    setIsSending(true);

    const formData = new FormData();
    formData.append("conversationId", conversationId);
    formData.append("audio", blob, "recording.webm");

    try {
      const res = await fetch("/api/turn", { method: "POST", body: formData });
      const data = (await res.json()) as {
        transcript?: string;
        reply?: string;
        transliteration?: string;
        translation?: string;
        userTranslation?: string;
        userTransliteration?: string;
        better?: string | null;
        betterTransliteration?: string | null;
        hint?: ReplyHint | null;
        goalsCompleted?: number[];
        outOfTime?: boolean;
        secondsRemaining?: number;
      };

      if (data.transcript) {
        setMessages((prev) => [
          ...prev,
          {
            role: "USER",
            content: data.transcript!,
            transliteration: data.userTransliteration,
            translation: data.userTranslation,
            better: data.better ?? null,
            betterTransliteration: data.betterTransliteration ?? null,
          },
        ]);
      }

      if (data.outOfTime) {
        await handleEndConversation(true);
        return;
      }

      if (data.reply) {
        setMessages((prev) => [
          ...prev,
          {
            role: "AGENT",
            content: data.reply!,
            transliteration: data.transliteration,
            translation: data.translation,
          },
        ]);
        setCurrentHint(data.hint ?? null);
        if (Array.isArray(data.goalsCompleted) && data.goalsCompleted.length > 0) {
          setCompletedGoals((prev) =>
            Array.from(new Set([...prev, ...data.goalsCompleted!])),
          );
        }
        const speechLang =
          activeMeta?.mode === "LEARN"
            ? (user?.nativeLanguage ?? user?.targetLanguage)
            : user?.targetLanguage;
        if (speechLang) {
          speakText(data.reply, speechLang);
        }
      }

      if (data.secondsRemaining !== undefined) {
        setSecondsLeft(data.secondsRemaining);
      }
    } catch (err) {
      console.error("Turn failed:", err);
    } finally {
      setIsSending(false);
    }
  }

  async function handleFinishPractice() {
    if (!conversationId) return;
    stopSpeaking();
    const userTurns = messages.filter((m) => m.role === "USER").length;
    if (userTurns === 0) {
      setConversationId(null);
      setActiveMeta(null);
      setPracticeCompleted(false);
      return;
    }

    try {
      await endMutation.mutateAsync({ conversationId });
      void utils.user.me.invalidate();
    } catch {
      // still show completion screen so user can navigate or retry
    }
    setPracticeCompleted(true);
  }

  async function handleEndConversation(timedOut = false) {
    if (!conversationId) return;
    stopSpeaking();

    try {
      await endMutation.mutateAsync({ conversationId });
      void utils.user.me.invalidate();
      void utils.learn.progress.invalidate();

      if (timedOut) {
        const reason = user?.planActive ? "out_of_minutes" : "trial_ended";
        router.push(`/conversation/${conversationId}?paywall=${reason}`);
      } else {
        router.push(`/conversation/${conversationId}`);
      }
    } catch {
      router.push(`/conversation/${conversationId}`);
    }
  }

  useEffect(() => {
    const cache = ttsCacheRef.current;
    return () => {
      stopSpeaking();
      cache.forEach((url) => URL.revokeObjectURL(url));
      cache.clear();
      if (recTimerRef.current) clearInterval(recTimerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [stopSpeaking]);

  // Active Practice conversation & completion view
  if (conversationId && activeMeta?.mode === "PRACTICE") {
    return (
      <div className="yappr-focus-dark flex min-h-screen flex-col bg-[#3B0A1E] text-white">
        {paywallReason && (
          <Paywall reason={paywallReason} onClose={() => setPaywallReason(null)} />
        )}

        {/* Top bar */}
        <header className="mx-auto flex w-full max-w-[1200px] items-center justify-between px-5 py-5 md:px-6 md:py-6">
          <button
            type="button"
            disabled={endMutation.isPending || isRecording}
            onClick={() => {
              if (practiceCompleted) {
                setConversationId(null);
                setActiveMeta(null);
                setPracticeCompleted(false);
              } else {
                void handleFinishPractice();
              }
            }}
            className="cta rounded-full border border-[#FFB0CE]/45 bg-transparent px-5 py-1.5 text-sm font-semibold text-white transition hover:bg-white/10 disabled:opacity-50"
          >
            {endMutation.isPending ? "Saving..." : "End"}
          </button>

          <h1 className="font-display m-0 hidden text-lg font-black tracking-tight text-white md:block md:text-xl">
            {activeMeta.title}
          </h1>

          <div className="flex items-center gap-2.5">
            <span className="text-sm font-semibold text-white">Show English</span>
            <button
              type="button"
              role="switch"
              aria-checked={showEnglish}
              aria-label="Show English"
              onClick={() => setShowEnglish((v) => !v)}
              className={`relative inline-flex h-7 w-12 items-center rounded-full border-2 transition-colors ${
                showEnglish
                  ? "border-[#FFD64A] bg-[#FFD64A]"
                  : "border-[#FFB0CE]/40 bg-transparent"
              }`}
            >
              <span
                className={`inline-block h-5 w-5 rounded-full transition-transform ${
                  showEnglish
                    ? "translate-x-5 bg-[#3B0A1E]"
                    : "translate-x-0.5 bg-white"
                }`}
              />
            </button>
          </div>
        </header>

        {showLowBanner && secondsLeft > 0 && secondsLeft <= 60 && (
          <div className="flex items-center justify-center gap-3 bg-[#D4220E]/20 px-4 py-2">
            <span className="text-sm font-medium text-[#FFB0CE]">
              {formatTime(secondsLeft)} left
            </span>
            <button
              type="button"
              onClick={() => setPaywallReason("low_balance")}
              className="cta rounded-full bg-[#D4220E] px-3 py-1 text-xs font-semibold text-white"
            >
              Get more minutes
            </button>
          </div>
        )}

        {/* Compact goals strip on mobile */}
        {activeMeta.goals.length > 0 && (
          <ul
            aria-label="Your goals"
            className="mx-auto mb-3.5 flex w-full max-w-[1160px] list-none flex-wrap gap-x-[18px] gap-y-2 px-5 lg:hidden"
          >
            {activeMeta.goals.map((goal, idx) => {
              const done = completedGoals.includes(idx);
              return (
                <li
                  key={goal}
                  className="flex items-center gap-2 text-base font-semibold text-white"
                >
                  <span
                    aria-hidden="true"
                    className="h-[22px] w-[22px] flex-none rounded-full border-2 border-[#FFD64A]"
                    style={{ background: done ? "#FFD64A" : "transparent" }}
                  />
                  <span>{goal}</span>
                </li>
              );
            })}
          </ul>
        )}

        {/* Main 2-column Practice area */}
        <main className="mx-auto flex w-full max-w-[1160px] flex-1 flex-col gap-6 px-5 pb-4 pt-2 lg:grid lg:grid-cols-[0.88fr_1.12fr] lg:items-center lg:gap-10 lg:px-6 lg:pb-12 lg:pt-4">
          {/* Left column: Mouth mic OR Completion screen + Goals */}
          <div className="sticky bottom-0 z-[2] flex flex-col items-center bg-[#3B0A1E] pb-1.5 pt-2.5 text-center lg:static lg:bg-transparent lg:p-0">
            {!practiceCompleted ? (
              <>
                <button
                  type="button"
                  onClick={isRecording ? stopRecording : startRecording}
                  disabled={isSending || isSpeaking}
                  aria-label={
                    isRecording ? "Stop recording" : "Tap to speak"
                  }
                  className={`mouth group relative flex items-center justify-center rounded-full border-0 bg-transparent p-2 disabled:opacity-60 ${
                    isRecording ? "scale-105" : ""
                  }`}
                >
                  <svg
                    width="220"
                    height="120"
                    viewBox="0 0 220 120"
                    className="overflow-visible"
                    aria-hidden="true"
                  >
                    {/* Outer lips */}
                    <path
                      d="M8,60 C46,16 84,14 110,28 C136,14 174,16 212,60 C174,104 136,108 110,108 C84,108 46,104 8,60 Z"
                      fill="#D4220E"
                    />
                    {/* Mouth opening */}
                    <path
                      d="M44,60 C72,44 148,44 176,60 C148,84 72,84 44,60 Z"
                      fill="#3B0A1E"
                    />
                    {/* Pink tongue */}
                    <path
                      d="M74,73 Q110,58 146,73 Q110,83 74,73 Z"
                      fill="#FFB0CE"
                    />
                  </svg>
                  <span
                    className={`absolute flex h-10 w-10 items-center justify-center rounded-full transition ${
                      isRecording
                        ? "animate-pulse bg-[#FFD64A] text-[#3B0A1E]"
                        : "text-white"
                    }`}
                  >
                    <MicIcon />
                  </span>
                </button>

                {micError && (
                  <p className="mt-2 max-w-xs text-sm font-medium text-[#D4220E]">
                    {micError}
                  </p>
                )}

                <p className="mt-4 text-base font-bold text-white">
                  {isRecording
                    ? `Listening... Tap to stop (${formatTime(recordingTime)})`
                    : isSending
                      ? "Thinking..."
                      : isSpeaking
                        ? "Listen to Yappr..."
                        : "Your turn. Tap to speak"}
                </p>
              </>
            ) : (
              <div className="pop flex flex-col items-center">
                <h2
                  className="font-display m-0 font-black leading-[0.98] tracking-[-0.02em] text-white"
                  style={{
                    fontStretch: "100%",
                    fontSize: "clamp(42px, 5vw, 62px)",
                  }}
                >
                  You got
                  <br />
                  through it
                </h2>

                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => router.push(`/conversation/${conversationId}`)}
                    className="cta cta-light rounded-full bg-[#FFD64A] px-6 py-3 text-sm font-bold text-[#3B0A1E]"
                  >
                    See my review
                  </button>
                  <button
                    type="button"
                    disabled={startMutation.isPending}
                    onClick={() => handleStart("PRACTICE", activeMeta.slug)}
                    className="cta rounded-full border border-[#FFB0CE]/45 bg-transparent px-6 py-3 text-sm font-bold text-white hover:bg-white/10 disabled:opacity-50"
                  >
                    Do it again
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setConversationId(null);
                    setActiveMeta(null);
                    setPracticeCompleted(false);
                  }}
                  className="plain mt-5 border-0 bg-transparent text-sm font-semibold text-[#FFB0CE] underline underline-offset-4"
                >
                  Pick another situation
                </button>
              </div>
            )}

            {/* Goals checklist (desktop) */}
            {activeMeta.goals.length > 0 && (
              <ul className="mt-8 hidden flex-col items-start gap-3 text-left lg:flex">
                {activeMeta.goals.map((goal, idx) => {
                  const done = completedGoals.includes(idx);
                  return (
                    <li
                      key={goal}
                      className="flex items-center gap-3 text-sm font-semibold text-white"
                    >
                      {done ? (
                        <span className="flex h-6 w-6 flex-none items-center justify-center rounded-full bg-[#FFD64A] text-[#3B0A1E]">
                          <svg
                            width="14"
                            height="14"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="3.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d="M5 12.5l4.5 4.5L19 7.5" />
                          </svg>
                        </span>
                      ) : (
                        <span className="h-6 w-6 flex-none rounded-full border-2 border-[#FFD64A]" />
                      )}
                      <span>{goal}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Right column: Conversation transcript + Better + Hint */}
          <div className="order-first flex flex-1 flex-col justify-end gap-5 overflow-y-auto pr-1 lg:order-none lg:max-h-[74vh] lg:justify-start">
            {messages.map((m, i) => {
              const isUser = m.role === "USER";
              return (
                <div
                  key={i}
                  className={`pop flex max-w-[85%] flex-col gap-1.5 ${
                    isUser ? "items-end self-end" : "items-start self-start"
                  }`}
                >
                  <div
                    className={
                      isUser
                        ? "rounded-[24px_24px_4px_24px] bg-[#FFD64A] px-6 py-4 text-[#3B0A1E] shadow-sm"
                        : "rounded-[24px_24px_24px_4px] bg-white px-6 py-4 text-[#3B0A1E] shadow-sm"
                    }
                  >
                    <p className="m-0 text-xl font-extrabold leading-snug">
                      {m.content}
                    </p>
                    {m.transliteration && (
                      <p className="m-0 mt-1 text-sm font-bold text-[#3B0A1E]">
                        {m.transliteration}
                      </p>
                    )}
                    {showEnglish && m.translation && (
                      <p className="m-0 mt-0.5 text-sm font-medium text-[#3B0A1E]/75">
                        {m.translation}
                      </p>
                    )}
                    {!isUser && user?.targetLanguage && (
                      <button
                        type="button"
                        onClick={() => speakText(m.content, user.targetLanguage!)}
                        className="mt-2 rounded-full bg-[#3B0A1E]/10 px-2.5 py-0.5 text-[11px] font-bold text-[#3B0A1E] transition hover:bg-[#3B0A1E]/20"
                      >
                        Replay
                      </button>
                    )}
                  </div>

                  {isUser && m.better && (
                    <div className="mt-1 text-right text-sm">
                      <span className="font-medium text-[#FFB0CE]">Better: </span>
                      <span className="font-bold text-white">{m.better}</span>
                      {m.betterTransliteration && (
                        <p className="m-0 text-xs font-semibold text-white/90">
                          {m.betterTransliteration}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {isSending && (
              <div className="pop playing flex max-w-[80%] items-center gap-3 self-start rounded-[24px_24px_24px_4px] bg-white px-6 py-4 text-[#3B0A1E]">
                <WaveBars color="bg-[#3B0A1E]" />
                <span className="text-sm font-bold text-[#3B0A1E]/70">
                  Replying...
                </span>
              </div>
            )}

            {!practiceCompleted && !isSending && currentHint && (
              <div className="pop max-w-[85%] self-end rounded-[24px_24px_4px_24px] border border-dashed border-[#FFD64A]/70 bg-[#FFD64A]/[0.04] px-6 py-4 text-left">
                <p className="m-0 text-lg font-extrabold leading-snug text-[#FFD64A]">
                  {currentHint.text}
                </p>
                {currentHint.transliteration && (
                  <p className="m-0 mt-1 text-sm font-bold text-white">
                    {currentHint.transliteration}
                  </p>
                )}
                {showEnglish && currentHint.translation && (
                  <p className="m-0 mt-0.5 text-sm font-medium text-[#F3CBDA]">
                    {currentHint.translation}
                  </p>
                )}
              </div>
            )}

            <div ref={transcriptEndRef} />
          </div>
        </main>
      </div>
    );
  }

  // Active conversation view (Learn mode)
  if (conversationId) {
    const userTurns = messages.filter((m) => m.role === "USER").length;

    return (
      <div className="yappr-focus-dark flex min-h-screen flex-col bg-ink text-white">
        {paywallReason && (
          <Paywall reason={paywallReason} onClose={() => setPaywallReason(null)} />
        )}

        <header className="flex items-center justify-between border-b border-pink/15 px-4 py-4 sm:px-8">
          <div className="flex items-center gap-3">
            <span className="font-display text-xl font-black tracking-tight text-butter">
              Yappr
            </span>
            {activeMeta && (
              <span className="hidden rounded-full bg-pink/15 px-3 py-0.5 text-xs font-semibold text-pink sm:inline-block">
                {activeMeta.mode === "LEARN" ? "Learn" : "Practice"} &middot;{" "}
                {activeMeta.title}
              </span>
            )}
          </div>
          <span
            className={`rounded-full px-3.5 py-1 font-mono text-sm font-bold ${
              secondsLeft <= 60
                ? "bg-lip/20 text-lip"
                : "bg-butter/15 text-butter"
            }`}
          >
            {formatTime(secondsLeft)}
          </span>
        </header>

        {activeMeta && (
          <div className="border-b border-pink/10 bg-white/[0.04] px-4 py-2.5 text-center sm:px-8">
            <p className="text-xs font-medium text-pink/90 sm:text-sm">
              <span className="font-bold text-butter">Goal:</span>{" "}
              {activeMeta.guide}
            </p>
          </div>
        )}

        {showLowBanner && secondsLeft > 0 && secondsLeft <= 60 && (
          <div className="flex items-center justify-center gap-3 bg-lip/20 px-4 py-2">
            <span className="text-sm font-medium text-lip">1 minute left</span>
            <button
              onClick={() => setPaywallReason("low_balance")}
              className="cta rounded-full bg-lip px-3 py-1 text-xs font-semibold text-white"
            >
              Get more minutes
            </button>
          </div>
        )}

        <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 overflow-y-auto px-4 py-6 sm:px-6">
          {messages.length === 0 && !isSending && (
            <div className="pop rounded-[28px] bg-white/10 p-6 text-center">
              <p className="font-display text-lg font-bold text-butter">
                Your turn to start!
              </p>
              <p className="mt-1 text-sm text-pink/90">
                Tap the mic button below and say hello in{" "}
                {getLanguageName(user?.targetLanguage ?? "")}.
              </p>
            </div>
          )}

          {messages.map((m, i) => {
            const isUser = m.role === "USER";
            const isLastAgent = !isUser && i === messages.length - 1;
            return (
              <div
                key={i}
                className={`pop flex max-w-[88%] flex-col gap-1.5 ${
                  isUser ? "items-end self-end" : "items-start self-start"
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-pink">
                    {isUser ? "You" : "Yappr"}
                  </span>
                  {!isUser && (user?.nativeLanguage || user?.targetLanguage) && (
                    <button
                      type="button"
                      onClick={() =>
                        speakText(
                          m.content,
                          (user.nativeLanguage ?? user.targetLanguage)!,
                        )
                      }
                      className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-pink transition hover:bg-white/20 hover:text-white"
                    >
                      {isSpeaking && isLastAgent ? "Speaking..." : "Replay"}
                    </button>
                  )}
                </div>

                <div
                  className={
                    isUser
                      ? "rounded-[28px_28px_4px_28px] bg-butter px-6 py-4 text-base font-medium leading-relaxed text-ink shadow-sm"
                      : "rounded-[28px_28px_28px_4px] bg-white px-6 py-4 text-base font-medium leading-relaxed text-ink shadow-sm"
                  }
                >
                  {isSpeaking && isLastAgent && (
                    <div className="playing mb-2">
                      <WaveBars color="bg-lip" />
                    </div>
                  )}
                  <p className="m-0">{m.content}</p>
                </div>

                {!isUser && m.translation && (
                  <div className="mt-0.5">
                    <button
                      type="button"
                      onClick={() =>
                        setShowTranslation((prev) => ({ ...prev, [i]: !prev[i] }))
                      }
                      className="text-xs font-medium text-pink/80 transition hover:text-white"
                    >
                      {showTranslation[i]
                        ? "Hide translation"
                        : "Show translation"}
                    </button>
                    {showTranslation[i] && (
                      <p className="pop mt-1 rounded-2xl bg-white/10 px-4 py-2 text-xs italic text-blush">
                        {m.translation}
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {isRecording && (
            <div className="pop talking flex max-w-[88%] flex-col items-end gap-1.5 self-end">
              <span className="text-xs font-semibold text-butter">
                Listening...
              </span>
              <div className="flex items-center gap-3 rounded-[28px_28px_4px_28px] bg-butter px-6 py-4 text-ink">
                <WaveBars color="bg-lip" />
                <span className="font-mono text-sm font-bold text-lip">
                  {formatTime(recordingTime)}
                </span>
              </div>
            </div>
          )}

          {isSending && (
            <div className="pop playing flex max-w-[88%] flex-col items-start gap-1.5 self-start">
              <span className="text-xs font-semibold text-pink">Yappr</span>
              <div className="flex items-center gap-3 rounded-[28px_28px_28px_4px] bg-white px-6 py-4 text-ink">
                <WaveBars color="bg-ink" />
                <span className="text-sm font-semibold text-ink/70">
                  Listening &amp; replying...
                </span>
              </div>
            </div>
          )}

          <div ref={transcriptEndRef} />
        </div>

        <div className="border-t border-pink/15 bg-ink/95 px-4 py-4 backdrop-blur">
          <div className="mx-auto max-w-2xl">
            {micError && (
              <p className="mb-2 text-center text-sm font-medium text-lip">
                {micError}
              </p>
            )}
            <p className="mb-3 text-center text-xs font-medium text-pink/80">
              {isRecording
                ? "Speak naturally — tap Stop when you finish your sentence"
                : isSending
                  ? "Processing your reply..."
                  : isSpeaking
                    ? "Listen to Yappr..."
                    : userTurns < 2
                      ? `Your turn — tap Record to reply (${userTurns}/2 replies for feedback)`
                      : "Your turn — tap Record to continue or End for feedback"}
            </p>
            <div className="flex items-center justify-center gap-3">
              {isRecording ? (
                <button
                  onClick={stopRecording}
                  className="cta flex items-center gap-2.5 rounded-full bg-lip px-7 py-3.5 font-display text-base font-bold text-white shadow-lg"
                >
                  <span className="h-3 w-3 animate-pulse rounded-full bg-white" />
                  Stop {formatTime(recordingTime)}
                </button>
              ) : (
                <button
                  onClick={startRecording}
                  disabled={isSending || isSpeaking}
                  className="cta flex items-center gap-2.5 rounded-full bg-butter px-7 py-3.5 font-display text-base font-bold text-ink shadow-lg disabled:opacity-50"
                >
                  <MicIcon />
                  {isSpeaking ? "Listening..." : "Tap to speak"}
                </button>
              )}
              <button
                onClick={() => handleEndConversation(false)}
                disabled={endMutation.isPending || isRecording}
                className="cta rounded-full bg-white/10 px-6 py-3.5 text-sm font-semibold text-pink transition hover:bg-white/20 hover:text-white disabled:opacity-40"
              >
                {endMutation.isPending ? "Finishing..." : "End & Score"}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Coach browse view
  const N = LEARN_PATH.length;
  const doneCount = LEARN_PATH.filter((s) => isStepCompleted(s.slug)).length;
  const firstOpenIdx = LEARN_PATH.findIndex((s) => !isStepCompleted(s.slug));
  const nextIdx = firstOpenIdx === -1 ? N - 1 : firstOpenIdx;

  const selectedStep = LEARN_PATH[sel] ?? LEARN_PATH[0]!;
  const isDone = isStepCompleted(selectedStep.slug);
  const isUnlocked = isStepUnlocked(sel);
  const isLocked = !isUnlocked;
  const isOpen = isUnlocked && !isDone;

  const targetLangName = getLanguageName(user?.targetLanguage ?? "");
  const targetLangUI = getLanguageUI(user?.targetLanguage);
  const levelLabel = user?.level
    ? user.level.charAt(0) + user.level.slice(1).toLowerCase()
    : "beginner";

  const statusText = isDone
    ? `Lesson ${sel + 1} is done`
    : isLocked
      ? `Lesson ${sel + 1} is locked for now`
      : `Lesson ${sel + 1} is ready`;
  const statusColor = isLocked ? "#FFB0CE" : "#FFD64A";

  const hindiPhrases =
    user?.targetLanguage === "hi"
      ? SAMPLE_PHRASES[selectedStep.slug]
      : undefined;

  function openLesson(index: number) {
    setSel(index);
    if (detailRef.current) {
      const reduced = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      detailRef.current.scrollIntoView({
        block: "center",
        behavior: reduced ? "auto" : "smooth",
      });
    }
  }

  return (
    <div
      className="yappr-focus-dark min-h-screen overflow-x-clip bg-[#3B0A1E] text-white"
      style={{ fontSize: 18 }}
    >
      <style>{`
        .coach-toggle:hover { color: #FFD64A; }
        .coach-tooth { transition: height 0.35s cubic-bezier(.2,.9,.3,1.35), background-color 0.5s; }
        .coach-tooth:hover { filter: brightness(1.07); }
        .coach-tooth:focus-visible, .coach-row:focus-visible { outline: 4px solid #A5DAF2; outline-offset: -5px; }
        .coach-row { transition: background-color 0.2s; }
        .coach-row:hover { background: #4C142C !important; }
        @media (min-width: 768px) {
          .coach-top > * { flex: 1 1 0; }
          .coach-top > .coach-title { text-align: center; }
          .coach-top > p { justify-content: flex-end; }
        }
        @media (max-width: 767px) {
          .coach-hero { height: 272px !important; }
          .coach-hero-pink { height: 108px !important; }
          .coach-hero-lip { height: 170px !important; }
          .coach-tooth-li { padding-top: var(--edge-mobile) !important; }
          .coach-tooth { height: var(--tooth-h-mobile) !important; }
          .coach-mode-pill { top: 46px !important; }
          .coach-toggle { min-height: 44px !important; padding: 0 20px !important; }
        }
        @media (prefers-reduced-motion: reduce) {
          .coach-tooth, .coach-row, .cta { transition: none !important; }
        }
      `}</style>

      {paywallReason && (
        <Paywall reason={paywallReason} onClose={() => setPaywallReason(null)} />
      )}

      {startMutation.isPending && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-[#3B0A1E]/85 backdrop-blur-sm">
          <div className="playing rounded-3xl bg-white px-8 py-6 text-[#3B0A1E] shadow-2xl">
            <div className="mb-3 flex justify-center">
              <WaveBars color="bg-lip" />
            </div>
            <p className="font-display text-lg font-black">
              Starting your session...
            </p>
            <p className="mt-1 text-center text-xs font-medium text-[#3B0A1E]/65">
              Yappr is preparing your first prompt
            </p>
          </div>
        </div>
      )}

      {/* Pink Header */}
      <header className="relative bg-[#FFB0CE] px-5 text-[#3B0A1E] md:px-6">
        <div className="coach-top mx-auto flex min-h-[68px] max-w-[1200px] items-center justify-between gap-3 md:min-h-[88px] md:gap-x-6">
          <Link
            href="/dashboard"
            className="plain hidden min-h-[44px] items-center gap-1.5 font-semibold text-[#3B0A1E] no-underline hover:text-[#D4220E] md:inline-flex"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M14.5 6l-6 6 6 6" />
            </svg>
            Dashboard
          </Link>

          <h1
            className="coach-title font-display m-0 text-[24px] font-black leading-[1.1] md:text-[26px]"
            style={{ fontStretch: "110%" }}
          >
            Speaking coach
          </h1>

          <Link
            href="/onboarding?edit=1"
            aria-label={`${targetLangName || "Language"}, ${levelLabel}. Change`}
            className="plain inline-flex min-h-[44px] items-center gap-1 rounded-full bg-[#FFEDF3] pl-4 pr-3 font-bold text-[#3B0A1E] no-underline md:hidden"
          >
            {targetLangName || "Language"}
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M6 9.5l6 6 6-6" />
            </svg>
          </Link>

          <p className="m-0 hidden items-center gap-3 font-semibold md:flex">
            <span>
              {targetLangName
                ? `${targetLangName}, ${levelLabel}`
                : "Set your language"}
            </span>
            <Link
              href="/onboarding?edit=1"
              className="plain py-[11px] font-bold text-[#3B0A1E] underline underline-offset-4 hover:text-[#D4220E]"
            >
              Change
            </Link>
          </p>
        </div>
      </header>

      {/* Hero Mouth + Teeth + Mode Toggle */}
      <section aria-label="Lessons" className="coach-hero relative h-[396px]">
        <div
          aria-hidden="true"
          className="coach-hero-pink absolute left-0 right-0 -top-0.5 h-[154px] bg-[#FFB0CE]"
        />
        <svg
          viewBox="0 0 1200 420"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="absolute inset-0 block h-full w-full"
        >
          <path d="M0,190Q600,90 1200,190V420H0Z" fill="#3B0A1E" />
        </svg>

        <ol className="absolute left-0 right-0 top-0 m-0 flex list-none px-1 py-0">
          {LEARN_PATH.map((step, i) => {
            const x = (i + 0.5) / N;
            const edge = 237 - 4 * x * (1 - x) * 66;
            const edgeMobile = 155 - 4 * x * (1 - x) * 43;
            const d = isStepCompleted(step.slug);
            const unlocked = isStepUnlocked(i);
            const locked = !unlocked;
            const on = i === sel && tab === "learn";
            const enamel = d ? "#FFD64A" : locked ? "#CFA9B8" : "#fff";
            const ink = i === nextIdx && !d ? "#D4220E" : "#3B0A1E";
            const label = `Lesson ${i + 1}, ${step.title}, ${
              d ? "done" : locked ? "locked" : "ready"
            }`;

            return (
              <li
                key={step.slug}
                className="coach-tooth-li min-w-0 flex-1"
                style={{
                  paddingLeft: "clamp(1px, 0.3vw, 4px)",
                  paddingRight: "clamp(1px, 0.3vw, 4px)",
                  paddingTop: `${Math.round(edge - 40)}px`,
                  ["--edge-mobile" as string]: `${Math.round(edgeMobile - 26)}px`,
                  ["--tooth-h-mobile" as string]: on ? "136px" : "106px",
                }}
              >
                <button
                  type="button"
                  className="coach-tooth flex w-full flex-col items-center justify-end gap-1.5 border-0 pb-4"
                  aria-pressed={on}
                  aria-label={label}
                  onClick={() => {
                    setTab("learn");
                    setSel(i);
                  }}
                  style={{
                    height: on ? 192 : 146,
                    borderRadius:
                      "0 0 clamp(13px, 3vw, 40px) clamp(13px, 3vw, 40px)",
                    background: enamel,
                    color: ink,
                  }}
                >
                  {d && (
                    <svg
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M5 12.5l4.5 4.5L19 7.5" />
                    </svg>
                  )}
                  {locked && (
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.6"
                      strokeLinecap="round"
                      aria-hidden="true"
                    >
                      <rect x="5" y="11" width="14" height="9.5" rx="2.5" />
                      <path d="M8 11V7.5a4 4 0 0 1 8 0V11" />
                    </svg>
                  )}
                  <span
                    className="font-display font-black leading-none"
                    style={{ fontSize: "clamp(18px, 3.2vw, 42px)" }}
                  >
                    {i + 1}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>

        {/* Red upper lip overlay */}
        <svg
          viewBox="0 0 1200 260"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="coach-hero-lip pointer-events-none absolute left-0 top-0 block h-[260px] w-full"
        >
          <path
            d="M0,150C200,120 380,8 520,8C570,8 586,30 600,38C614,30 630,8 680,8C820,8 1000,120 1200,150V237Q600,105 0,237Z"
            fill="#D4220E"
          />
        </svg>

        {/* Learn / Practice toggle pill */}
        <div
          role="group"
          aria-label="Coach mode"
          className="coach-mode-pill absolute left-1/2 top-[72px] flex -translate-x-1/2 gap-1 rounded-full bg-[#3B0A1E] p-[5px]"
        >
          <button
            type="button"
            aria-pressed={tab === "learn"}
            onClick={() => setTab("learn")}
            className="coach-toggle min-h-[48px] rounded-full border-0 font-bold"
            style={{
              padding: "0 clamp(20px, 3vw, 34px)",
              background: tab === "learn" ? "#FFD64A" : "transparent",
              color: tab === "learn" ? "#3B0A1E" : "#fff",
            }}
          >
            Learn
          </button>
          <button
            type="button"
            aria-pressed={tab === "practice"}
            onClick={() => setTab("practice")}
            className="coach-toggle min-h-[48px] rounded-full border-0 font-bold"
            style={{
              padding: "0 clamp(20px, 3vw, 34px)",
              background: tab === "practice" ? "#FFD64A" : "transparent",
              color: tab === "practice" ? "#3B0A1E" : "#fff",
            }}
          >
            Practice
          </button>
        </div>
      </section>

      <main className="mx-auto flex max-w-[1200px] flex-col gap-[60px] px-5 pb-12 pt-3 md:gap-24 md:px-6 md:pb-[72px] md:pt-5">
        {tab === "learn" ? (
          <>
            {/* Selected lesson detail */}
            <section
              ref={detailRef}
              aria-live="polite"
              className="grid items-start gap-x-[72px] gap-y-12"
              style={{
                gridTemplateColumns:
                  "repeat(auto-fit, minmax(min(420px, 100%), 1fr))",
              }}
            >
              <div className="flex flex-col items-start gap-[22px]">
                <p
                  className="m-0 text-[20px] font-semibold"
                  style={{ color: statusColor }}
                >
                  {statusText}
                </p>
                <h2
                  className="font-display m-0 font-black leading-[0.98] tracking-[-0.015em]"
                  style={{
                    fontStretch: "100%",
                    fontSize: "clamp(38px, 5.2vw, 68px)",
                    textWrap: "balance",
                  }}
                >
                  {selectedStep.title}
                </h2>
                <p className="m-0 max-w-[26em] text-[21px] leading-[1.5]">
                  {selectedStep.goal}
                </p>

                {isOpen && (
                  <button
                    type="button"
                    className="cta cta-light mt-2 inline-flex min-h-[64px] w-full items-center justify-center gap-3 rounded-full border-0 bg-[#FFD64A] px-[34px] text-[21px] font-bold text-[#3B0A1E] md:w-auto"
                    disabled={startMutation.isPending}
                    onClick={() => handleStart("LEARN", selectedStep.slug)}
                  >
                    <MicIcon />
                    Start lesson {sel + 1}
                  </button>
                )}

                {isDone && (
                  <div className="mt-2 flex w-full flex-wrap gap-3.5 md:w-auto">
                    {nextIdx < N && nextIdx !== sel && (
                      <button
                        type="button"
                        className="cta cta-light min-h-[60px] w-full rounded-full border-0 bg-[#FFD64A] px-8 text-[20px] font-bold text-[#3B0A1E] md:w-auto"
                        onClick={() => setSel(nextIdx)}
                      >
                        Go to lesson {nextIdx + 1}
                      </button>
                    )}
                    <button
                      type="button"
                      className="cta inline-flex min-h-[60px] w-full items-center justify-center gap-3 rounded-full border-2 border-[#FFD64A] bg-transparent px-8 text-[20px] font-bold text-[#FFD64A] md:w-auto"
                      disabled={startMutation.isPending}
                      onClick={() => handleStart("LEARN", selectedStep.slug)}
                    >
                      <MicIcon />
                      Practise it
                    </button>
                  </div>
                )}

                {isLocked && (
                  <button
                    type="button"
                    className="cta mt-2 inline-flex min-h-[60px] w-full items-center justify-center rounded-full border-2 border-[#FFB0CE] bg-transparent px-8 text-[20px] font-bold text-[#FFB0CE] md:w-auto"
                    onClick={() => setSel(nextIdx)}
                  >
                    Go to lesson {nextIdx + 1} first
                  </button>
                )}
              </div>

              {/* Right column: phrases preview */}
              <div className="flex flex-col gap-3.5">
                <h3 className="m-0 mb-1 text-[18px] font-semibold">
                  You’ll be able to say
                </h3>
                {hindiPhrases ? (
                  hindiPhrases.map(([hi, say, en], i) => (
                    <div
                      key={i}
                      className="max-w-[92%] px-7 pb-[18px] pt-4 text-[#3B0A1E]"
                      style={{
                        alignSelf: i % 2 ? "flex-end" : "flex-start",
                        borderRadius: i % 2
                          ? "30px 30px 4px 30px"
                          : "30px 30px 30px 4px",
                        background:
                          i === 0 ? "#fff" : i === 1 ? "#FFD64A" : "#FFB0CE",
                      }}
                    >
                      <p
                        lang="hi"
                        className="m-0 font-extrabold leading-[1.25]"
                        style={{
                          fontFamily:
                            "'Baloo 2', 'Kohinoor Devanagari', 'Nirmala UI', sans-serif",
                          fontSize:
                            i === 0
                              ? "clamp(38px, 4vw, 54px)"
                              : "clamp(28px, 2.6vw, 36px)",
                        }}
                      >
                        {hi}
                      </p>
                      <p className="m-0 text-[18px] leading-[1.4]">
                        <strong lang="hi-Latn">{say}</strong>, {en}
                      </p>
                    </div>
                  ))
                ) : (
                  <div className="flex flex-col gap-3.5">
                    <div className="max-w-[92%] self-start rounded-[30px_30px_30px_4px] bg-white px-7 pb-[18px] pt-4 text-[#3B0A1E]">
                      <p
                        lang={targetLangUI.id}
                        dir={targetLangUI.dir}
                        className="m-0 font-extrabold leading-[1.25]"
                        style={{
                          fontFamily: targetLangUI.font,
                          fontSize: "clamp(32px, 3.4vw, 44px)",
                        }}
                      >
                        {targetLangUI.hi}
                      </p>
                      <p className="m-0 text-[18px] leading-[1.4]">
                        Practice <strong>{selectedStep.title.toLowerCase()}</strong>{" "}
                        in {targetLangName}
                      </p>
                    </div>
                    <div className="max-w-[92%] self-end rounded-[30px_30px_4px_30px] bg-[#FFD64A] px-7 pb-[18px] pt-4 text-[#3B0A1E]">
                      <p className="m-0 text-[18px] font-semibold leading-[1.4]">
                        Yappr models each phrase out loud, explains it in{" "}
                        {getLanguageName(user?.nativeLanguage ?? "en")}, and
                        coaches you through a short role-play.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* Full lesson list */}
            <section className="flex flex-col gap-8">
              <div className="flex flex-wrap items-baseline justify-between gap-x-10 gap-y-2.5">
                <h2
                  className="font-display m-0 font-black leading-[1.05]"
                  style={{
                    fontStretch: "100%",
                    fontSize: "clamp(28px, 3vw, 38px)",
                  }}
                >
                  {doneCount} of {N} lessons done
                </h2>
                <p className="m-0 max-w-[34em] leading-[1.5] text-[#FFB0CE]">
                  Finish a lesson to turn its tooth gold and open the next one.
                </p>
              </div>

              <ol
                className="m-0 grid list-none gap-x-12 gap-y-1 p-0"
                style={{
                  gridTemplateColumns:
                    "repeat(auto-fit, minmax(min(420px, 100%), 1fr))",
                }}
              >
                {LEARN_PATH.map((step, i) => {
                  const d = isStepCompleted(step.slug);
                  const unlocked = isStepUnlocked(i);
                  const locked = !unlocked;
                  const on = i === sel;
                  const enamel = d ? "#FFD64A" : locked ? "#CFA9B8" : "#fff";
                  const ink = i === nextIdx && !d ? "#D4220E" : "#3B0A1E";
                  const label = `Lesson ${i + 1}, ${step.title}, ${
                    d ? "done" : locked ? "locked" : "ready"
                  }`;

                  return (
                    <li key={step.slug}>
                      <button
                        type="button"
                        className="coach-row flex min-h-[92px] w-full items-center gap-5 rounded-[22px] border-0 py-3.5 pl-3 pr-4 text-left text-white"
                        aria-label={label}
                        onClick={() => openLesson(i)}
                        style={{
                          background: on ? "#5A1A35" : "transparent",
                        }}
                      >
                        <span
                          aria-hidden="true"
                          className="font-display grid h-[58px] w-[46px] flex-none place-items-center rounded-[8px_8px_18px_18px] text-[24px] font-black"
                          style={{ background: enamel, color: ink }}
                        >
                          {i + 1}
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
                          <span className="text-[21px] font-bold leading-[1.25]">
                            {step.title}
                          </span>
                          <span className="leading-[1.4] text-[#F3CBDA]">
                            {step.goal}
                          </span>
                        </span>
                        {locked && (
                          <span className="flex-none text-[#D79BB2]">
                            <svg
                              width="20"
                              height="20"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.6"
                              strokeLinecap="round"
                              aria-hidden="true"
                            >
                              <rect
                                x="5"
                                y="11"
                                width="14"
                                height="9.5"
                                rx="2.5"
                              />
                              <path d="M8 11V7.5a4 4 0 0 1 8 0V11" />
                            </svg>
                          </span>
                        )}
                        {d && (
                          <span className="flex-none text-[#FFD64A]">
                            <svg
                              width="22"
                              height="22"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="3.4"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <path d="M5 12.5l4.5 4.5L19 7.5" />
                            </svg>
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ol>
            </section>
          </>
        ) : (
          /* Practice tab */
          (() => {
            const featuredScenarios = scenarios.filter((s) => !s.isFreeTalk);
            const selectedScenario =
              featuredScenarios[selectedScenarioIdx] ?? featuredScenarios[0];
            const freeTalkScenario = scenarios.find((s) => s.isFreeTalk);

            return (
              <div className="flex flex-col gap-16">
                {/* Featured selected situation hero */}
                {selectedScenario && (
                  <section
                    aria-live="polite"
                    className="grid items-center gap-x-[64px] gap-y-10"
                    style={{
                      gridTemplateColumns:
                        "repeat(auto-fit, minmax(min(400px, 100%), 1fr))",
                    }}
                  >
                    <div className="flex flex-col items-start gap-5">
                      <p className="m-0 text-base font-bold text-[#FFD64A]">
                        {selectedScenario.roleLabel}
                      </p>
                      <h2
                        className="font-display m-0 font-black leading-[0.98] tracking-[-0.02em] text-white"
                        style={{
                          fontStretch: "100%",
                          fontSize: "clamp(38px, 5vw, 64px)",
                          textWrap: "balance",
                        }}
                      >
                        {selectedScenario.title}
                      </h2>

                      <div className="mt-1 flex flex-col gap-3">
                        <p className="m-0 text-sm font-medium text-[#F3CBDA]">
                          In this conversation, try to:
                        </p>
                        <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
                          {selectedScenario.goals.map((goal) => (
                            <li
                              key={goal}
                              className="flex items-center gap-3 text-[15px] font-semibold text-white"
                            >
                              <span
                                aria-hidden="true"
                                className="h-5 w-5 flex-none rounded-full border-2 border-[#FFD64A]"
                              />
                              <span>{goal}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <button
                        type="button"
                        disabled={startMutation.isPending}
                        onClick={() =>
                          handleStart("PRACTICE", selectedScenario.slug)
                        }
                        className="cta cta-light mt-2 inline-flex min-h-[60px] w-full items-center justify-center gap-2.5 rounded-full border-0 bg-[#FFD64A] px-7 text-base font-bold text-[#3B0A1E] disabled:opacity-50 md:min-h-[56px] md:w-auto"
                      >
                        <MicIcon />
                        {startMutation.isPending ? "Starting..." : "Start talking"}
                      </button>
                    </div>

                    <div className="overflow-hidden rounded-[28px] shadow-xl">
                      <div className="aspect-[16/10] w-full">
                        <PracticeIllustration slug={selectedScenario.slug} />
                      </div>
                    </div>
                  </section>
                )}

                {/* Choose a situation 3-column grid */}
                <section className="flex flex-col gap-7">
                  <h2
                    className="font-display m-0 font-black leading-[1.05] text-white"
                    style={{
                      fontStretch: "100%",
                      fontSize: "clamp(28px, 3.4vw, 40px)",
                    }}
                  >
                    Choose a situation
                  </h2>

                  <div className="grid grid-cols-2 gap-x-5 gap-y-[26px] lg:grid-cols-3 lg:gap-x-6 lg:gap-y-8">
                    {featuredScenarios.map((s, idx) => {
                      const isSelected = idx === selectedScenarioIdx;
                      return (
                        <button
                          key={s.slug}
                          type="button"
                          onClick={() => {
                            setSelectedScenarioIdx(idx);
                            window.scrollTo({ top: 0, behavior: "smooth" });
                          }}
                          className="group flex flex-col border-0 bg-transparent p-0 text-left text-white"
                        >
                          <div
                            className={`aspect-[16/10] w-full overflow-hidden rounded-[22px] transition ${
                              isSelected
                                ? "ring-[3px] ring-[#FFD64A]"
                                : "ring-1 ring-white/10 group-hover:ring-2 group-hover:ring-[#FFB0CE]/60"
                            }`}
                          >
                            <PracticeIllustration slug={s.slug} />
                          </div>
                          <span className="mt-3 text-[16px] font-bold text-white">
                            {s.title}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* Got something else to say? */}
                {freeTalkScenario && (
                  <section className="flex flex-wrap items-center justify-between gap-4 rounded-[24px] border border-white/10 bg-[#4C142C] px-7 py-6">
                    <div>
                      <h3 className="m-0 text-lg font-bold text-white">
                        Got something else to say?
                      </h3>
                      <p className="m-0 mt-1 text-sm text-[#F3CBDA]">
                        Record anything you like and Yappr will show you a better
                        way to say it.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={startMutation.isPending}
                      onClick={() =>
                        handleStart("PRACTICE", freeTalkScenario.slug)
                      }
                      className="cta w-full rounded-full border border-[#FFB0CE]/50 bg-transparent px-6 py-2.5 text-sm font-bold text-white transition hover:bg-white/10 disabled:opacity-50 md:w-auto"
                    >
                      Say anything
                    </button>
                  </section>
                )}
              </div>
            );
          })()
        )}
      </main>

      {/* Bottom lip curve */}
      <svg
        viewBox="0 0 1200 220"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="block h-[130px] w-full md:h-[200px]"
      >
        <rect width="1200" height="220" fill="#FFB0CE" />
        <path d="M0,0H1200V20Q600,180 0,20Z" fill="#3B0A1E" />
        <path
          d="M0,18Q600,178 1200,18V88C1000,170 820,206 600,206C380,206 200,170 0,88Z"
          fill="#D4220E"
        />
      </svg>
      <div className="h-[74px] bg-[#FFB0CE] md:hidden" />
      <MobileNav active="coach" />
    </div>
  );
}
