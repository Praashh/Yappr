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

  const [paywallReason, setPaywallReason] = useState<PaywallReason | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<
    { role: "USER" | "AGENT"; content: string; translation?: string }[]
  >([]);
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
    title: string;
    guide: string;
  } | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const recTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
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
        title: step?.title ?? scenario?.title ?? slug.replace(/-/g, " "),
        guide:
          step?.goal ??
          scenario?.description ??
          "Listen to Yappr and reply out loud.",
      });
      setConversationId(result.conversationId);
      setSecondsLeft(result.secondsRemaining);
      setMessages(
        result.opening
          ? [
              {
                role: "AGENT",
                content: result.opening.reply,
                translation: result.opening.translation,
              },
            ]
          : [],
      );
      if (result.opening && user.targetLanguage) {
        speakText(result.opening.reply, user.targetLanguage);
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

  function speakText(text: string, langCode: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = getVoice(langCode);
    utter.rate = 0.9;
    setIsSpeaking(true);
    utter.onend = () => setIsSpeaking(false);
    utter.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utter);
  }

  async function startRecording() {
    setMicError(null);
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
        translation?: string;
        outOfTime?: boolean;
        secondsRemaining?: number;
      };

      if (data.transcript) {
        setMessages((prev) => [
          ...prev,
          { role: "USER", content: data.transcript! },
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
            translation: data.translation,
          },
        ]);
        if (user?.targetLanguage) {
          speakText(data.reply, user.targetLanguage);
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

  async function handleEndConversation(timedOut = false) {
    if (!conversationId) return;
    window.speechSynthesis?.cancel();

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
    return () => {
      window.speechSynthesis?.cancel();
      if (recTimerRef.current) clearInterval(recTimerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  // Active conversation view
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
                  {!isUser && user?.targetLanguage && (
                    <button
                      type="button"
                      onClick={() => speakText(m.content, user.targetLanguage!)}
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
        @media (min-width: 761px) {
          .coach-top > * { flex: 1 1 0; }
          .coach-top > .coach-title { text-align: center; }
          .coach-top > p { justify-content: flex-end; }
        }
        @media (max-width: 760px) {
          .coach-title { order: -1; width: 100%; padding-top: 22px; }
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
      <header className="relative bg-[#FFB0CE] px-6 text-[#3B0A1E]">
        <div className="coach-top mx-auto flex min-h-[88px] max-w-[1200px] flex-wrap items-center justify-between gap-x-6 gap-y-1">
          <Link
            href="/dashboard"
            className="plain inline-flex min-h-[44px] items-center gap-1.5 font-semibold text-[#3B0A1E] no-underline hover:text-[#D4220E]"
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
            className="coach-title font-display m-0 text-[26px] font-black leading-[1.1]"
            style={{ fontStretch: "110%" }}
          >
            Speaking coach
          </h1>

          <p className="m-0 flex items-center gap-3 font-semibold">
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
      <section aria-label="Lessons" className="relative h-[396px]">
        <div
          aria-hidden="true"
          className="absolute left-0 right-0 -top-0.5 h-[154px] bg-[#FFB0CE]"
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
                className="min-w-0 flex-1"
                style={{
                  paddingLeft: "clamp(1px, 0.3vw, 4px)",
                  paddingRight: "clamp(1px, 0.3vw, 4px)",
                  paddingTop: `${Math.round(edge - 40)}px`,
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
          className="pointer-events-none absolute left-0 top-0 block h-[260px] w-full"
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
          className="absolute left-1/2 top-[72px] flex -translate-x-1/2 gap-1 rounded-full bg-[#3B0A1E] p-[5px]"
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

      <main className="mx-auto flex max-w-[1200px] flex-col gap-24 px-6 pb-[72px] pt-5">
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
                    className="cta cta-light mt-2 inline-flex min-h-[64px] items-center gap-3 rounded-full border-0 bg-[#FFD64A] px-[34px] text-[21px] font-bold text-[#3B0A1E]"
                    disabled={startMutation.isPending}
                    onClick={() => handleStart("LEARN", selectedStep.slug)}
                  >
                    <MicIcon />
                    Start lesson {sel + 1}
                  </button>
                )}

                {isDone && (
                  <div className="mt-2 flex flex-wrap gap-3.5">
                    {nextIdx < N && nextIdx !== sel && (
                      <button
                        type="button"
                        className="cta cta-light min-h-[60px] rounded-full border-0 bg-[#FFD64A] px-8 text-[20px] font-bold text-[#3B0A1E]"
                        onClick={() => setSel(nextIdx)}
                      >
                        Go to lesson {nextIdx + 1}
                      </button>
                    )}
                    <button
                      type="button"
                      className="cta inline-flex min-h-[60px] items-center gap-3 rounded-full border-2 border-[#FFD64A] bg-transparent px-8 text-[20px] font-bold text-[#FFD64A]"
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
                    className="cta mt-2 inline-flex min-h-[60px] items-center rounded-full border-2 border-[#FFB0CE] bg-transparent px-8 text-[20px] font-bold text-[#FFB0CE]"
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
          <section className="flex flex-col gap-8">
            <div className="flex flex-wrap items-baseline justify-between gap-x-10 gap-y-2.5">
              <h2
                className="font-display m-0 font-black leading-[1.05]"
                style={{
                  fontStretch: "100%",
                  fontSize: "clamp(28px, 3.6vw, 46px)",
                }}
              >
                Pick a real-life situation
              </h2>
              <p className="m-0 max-w-[34em] leading-[1.5] text-[#FFB0CE]">
                Yappr plays the other person and talks first — just listen and
                reply out loud.
              </p>
            </div>

            <div
              className="grid gap-5"
              style={{
                gridTemplateColumns:
                  "repeat(auto-fit, minmax(min(320px, 100%), 1fr))",
              }}
            >
              {scenarios.map((s, idx) => (
                <button
                  key={s.slug}
                  type="button"
                  disabled={startMutation.isPending}
                  onClick={() => handleStart("PRACTICE", s.slug)}
                  className="pop cta group flex flex-col justify-between rounded-[32px_32px_32px_6px] border-0 bg-[#4C142C] p-7 text-left text-white transition hover:bg-[#5A1A35] disabled:opacity-50"
                  style={{ animationDelay: `${idx * 45}ms` }}
                >
                  <div>
                    <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFD64A] text-2xl">
                      {s.emoji}
                    </div>
                    <p
                      className="font-display mb-2 text-2xl font-black text-[#FFD64A]"
                      style={{ fontStretch: "105%" }}
                    >
                      {s.title}
                    </p>
                    <p className="m-0 text-[17px] leading-[1.5] text-[#F3CBDA]">
                      {s.description}
                    </p>
                  </div>
                  <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4">
                    <span className="text-sm font-semibold text-[#FFB0CE]">
                      Yappr talks first
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFD64A] px-4 py-1.5 text-sm font-bold text-[#3B0A1E]">
                      Start &rarr;
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}
      </main>

      {/* Bottom lip curve */}
      <svg
        viewBox="0 0 1200 220"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="block h-[200px] w-full"
      >
        <rect width="1200" height="220" fill="#FFB0CE" />
        <path d="M0,0H1200V20Q600,180 0,20Z" fill="#3B0A1E" />
        <path
          d="M0,18Q600,178 1200,18V88C1000,170 820,206 600,206C380,206 200,170 0,88Z"
          fill="#D4220E"
        />
      </svg>
    </div>
  );
}
