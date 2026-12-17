"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "~/trpc/react";
import { Paywall } from "~/components/Paywall";
import type { PaywallReason } from "~/components/Paywall";
import { LEARN_PATH, getStepBySlug } from "~/lib/learn-path";
import { getLanguageName, getVoice } from "~/lib/languages";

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

function MicIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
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
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("learn");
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
  const [showTranslation, setShowTranslation] = useState<Record<number, boolean>>({});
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

  const userQuery = api.user.me.useQuery();
  const scenariosQuery = api.scenario.list.useQuery();
  const progressQuery = api.learn.progress.useQuery();
  const user = userQuery.data;
  const scenarios = scenariosQuery.data ?? [];
  const progress = progressQuery.data ?? [];

  const startMutation = api.conversation.start.useMutation();
  const endMutation = api.conversation.end.useMutation();
  const utils = api.useUtils();

  // Auto-scroll
  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Low balance banner
  useEffect(() => {
    if (secondsLeft > 0 && secondsLeft <= 60) setShowLowBanner(true);
  }, [secondsLeft]);

  // Check step unlock
  function isStepUnlocked(idx: number): boolean {
    if (idx === 0) return true;
    const prevSlug = LEARN_PATH[idx - 1]!.slug;
    return progress.some((p) => p.stepSlug === prevSlug && p.completedAt);
  }

  function getStepScore(slug: string): number | null {
    const p = progress.find((pr) => pr.stepSlug === slug);
    return p ? p.bestScore : null;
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
      const scenario = mode === "PRACTICE" ? scenarios.find((s) => s.slug === slug) : null;
      setActiveMeta({
        mode,
        title: step?.title ?? scenario?.title ?? slug.replace(/-/g, " "),
        guide: step?.goal ?? scenario?.description ?? "Listen to Yappr and reply out loud.",
      });
      setConversationId(result.conversationId);
      setSecondsLeft(result.secondsRemaining);
      setMessages(
        result.opening
          ? [{ role: "AGENT", content: result.opening.reply, translation: result.opening.translation }]
          : [],
      );
      // Speak the opening
      if (result.opening && user.targetLanguage) {
        speakText(result.opening.reply, user.targetLanguage);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes("OUT_OF_TIME")) {
        setPaywallReason("trial_ended");
      } else if (msg.includes("STEP_LOCKED")) {
        // shouldn't happen with UI checks, but just in case
      } else if (msg.includes("LANGUAGE_NOT_SET")) {
        router.push("/onboarding");
      }
    }
  }

  // Speech synthesis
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

  // Recording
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

      // 2-minute cap (C9)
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
        // Cleanup stream
        streamRef.current?.getTracks().forEach((t) => t.stop());
        streamRef.current = null;

        if (chunksRef.current.length === 0 || !conversationId) return;

        const mimeType = recorder.mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: mimeType });
        await sendAudio(blob);
      };
    }
  }, [conversationId]);

  // Send audio to /api/turn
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
        handleEndConversation(true);
        return;
      }

      if (data.reply) {
        setMessages((prev) => [
          ...prev,
          { role: "AGENT", content: data.reply!, translation: data.translation },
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

  // End conversation
  async function handleEndConversation(timedOut = false) {
    if (!conversationId) return;
    window.speechSynthesis?.cancel();

    try {
      await endMutation.mutateAsync({ conversationId });
      utils.user.me.invalidate();
      utils.learn.progress.invalidate();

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

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      window.speechSynthesis?.cancel();
      if (recTimerRef.current) clearInterval(recTimerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  // If in an active conversation, show the conversation UI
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
                {activeMeta.mode === "LEARN" ? "Learn" : "Practice"} &middot; {activeMeta.title}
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

        {/* Guidance bar */}
        {activeMeta && (
          <div className="border-b border-pink/10 bg-white/[0.04] px-4 py-2.5 text-center sm:px-8">
            <p className="text-xs font-medium text-pink/90 sm:text-sm">
              <span className="font-bold text-butter">Goal:</span> {activeMeta.guide}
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

        {/* Messages */}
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
                      {showTranslation[i] ? "Hide translation" : "Show translation"}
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

          {/* Live recording bubble */}
          {isRecording && (
            <div className="pop talking flex max-w-[88%] flex-col items-end gap-1.5 self-end">
              <span className="text-xs font-semibold text-butter">Listening...</span>
              <div className="flex items-center gap-3 rounded-[28px_28px_4px_28px] bg-butter px-6 py-4 text-ink">
                <WaveBars color="bg-lip" />
                <span className="font-mono text-sm font-bold text-lip">
                  {formatTime(recordingTime)}
                </span>
              </div>
            </div>
          )}

          {/* Sending / thinking bubble */}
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

        {/* Controls */}
        <div className="border-t border-pink/15 bg-ink/95 px-4 py-4 backdrop-blur">
          <div className="mx-auto max-w-2xl">
            {micError && (
              <p className="mb-2 text-center text-sm font-medium text-lip">{micError}</p>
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

  // Selection UI (Learn / Practice tabs)
  return (
    <div className="yappr-focus-dark min-h-screen bg-ink text-white">
      {paywallReason && (
        <Paywall reason={paywallReason} onClose={() => setPaywallReason(null)} />
      )}

      {startMutation.isPending && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-ink/85 backdrop-blur-sm">
          <div className="playing rounded-3xl bg-white px-8 py-6 text-ink shadow-2xl">
            <div className="mb-3 flex justify-center">
              <WaveBars color="bg-lip" />
            </div>
            <p className="font-display text-lg font-black">Starting your session...</p>
            <p className="mt-1 text-center text-xs font-medium text-ink/65">
              Yappr is preparing your first prompt
            </p>
          </div>
        </div>
      )}

      <header className="flex items-center justify-between border-b border-pink/15 px-4 py-4 sm:px-8">
        <button
          onClick={() => router.push("/dashboard")}
          className="cta rounded-full bg-white/10 px-4 py-1.5 text-sm font-semibold text-pink transition hover:bg-white/20 hover:text-white"
        >
          &larr; Dashboard
        </button>
        <span className="font-display text-xl font-black tracking-tight text-butter">
          Yappr Coach
        </span>
        <div className="w-24" />
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-8">
        {/* Hero intro */}
        <div className="mb-8 text-center">
          <h1
            className="say font-display text-3xl font-black tracking-tight text-white sm:text-4xl"
            style={{ fontStretch: "112%" }}
          >
            {tab === "learn" ? "Follow your guided path" : "Pick a real-life situation"}
          </h1>
          <p className="mt-2 text-sm font-medium text-pink sm:text-base">
            {tab === "learn"
              ? "Step-by-step lessons with Yappr coaching you in your native language."
              : "Yappr plays the other person and talks first — just listen and reply."}
          </p>
          {user && (
            <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-xs font-semibold text-blush">
              <span>Learning {getLanguageName(user.targetLanguage ?? "")}</span>
              <span className="text-pink/50">&bull;</span>
              <span>{user.level.charAt(0) + user.level.slice(1).toLowerCase()}</span>
              <span className="text-pink/50">&bull;</span>
              <button
                onClick={() => router.push("/settings")}
                className="text-butter hover:underline"
              >
                Change
              </button>
            </div>
          )}
        </div>

        {/* Tabs */}
        <div className="mx-auto mb-8 flex max-w-md gap-1.5 rounded-full bg-white/10 p-1.5">
          <button
            onClick={() => setTab("learn")}
            className={`cta flex-1 rounded-full py-2.5 font-display text-sm font-bold transition ${
              tab === "learn" ? "bg-butter text-ink shadow" : "text-pink hover:text-white"
            }`}
          >
            Learn Path
          </button>
          <button
            onClick={() => setTab("practice")}
            className={`cta flex-1 rounded-full py-2.5 font-display text-sm font-bold transition ${
              tab === "practice" ? "bg-butter text-ink shadow" : "text-pink hover:text-white"
            }`}
          >
            Practice Scenes
          </button>
        </div>

        {tab === "learn" && (
          <div className="space-y-3">
            {LEARN_PATH.map((step, idx) => {
              const unlocked = isStepUnlocked(idx);
              const completed = isStepCompleted(step.slug);
              const score = getStepScore(step.slug);

              return (
                <button
                  key={step.slug}
                  disabled={!unlocked || startMutation.isPending}
                  onClick={() => handleStart("LEARN", step.slug)}
                  className={`pop group flex w-full items-center gap-4 rounded-3xl p-5 text-left transition ${
                    unlocked
                      ? "cta bg-white/10 hover:bg-white/15"
                      : "cursor-not-allowed bg-white/[0.03] opacity-45"
                  }`}
                  style={{ animationDelay: `${idx * 40}ms` }}
                >
                  <div
                    className={`flex h-12 w-12 flex-none items-center justify-center rounded-2xl font-display text-base font-black ${
                      completed
                        ? "bg-sky text-ink"
                        : unlocked
                          ? "bg-butter text-ink"
                          : "bg-white/10 text-pink/40"
                    }`}
                  >
                    {completed ? "\u2713" : idx + 1}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-lg font-bold text-white group-hover:text-butter">
                      {step.title}
                    </p>
                    <p className="text-sm text-pink/80">{step.goal}</p>
                  </div>
                  {score !== null ? (
                    <div className="text-right">
                      <span className="font-display text-2xl font-black text-butter">
                        {score}
                      </span>
                      <span className="block text-[10px] font-semibold uppercase tracking-wider text-pink/70">
                        Best
                      </span>
                    </div>
                  ) : unlocked ? (
                    <span className="rounded-full bg-butter/15 px-3.5 py-1.5 text-xs font-bold text-butter group-hover:bg-butter group-hover:text-ink">
                      Start &rarr;
                    </span>
                  ) : (
                    <span className="rounded-full bg-white/5 px-3 py-1 text-xs font-semibold text-pink/50">
                      Locked
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {tab === "practice" && (
          <div className="grid gap-4 sm:grid-cols-2">
            {scenarios.map((s, idx) => (
              <button
                key={s.slug}
                disabled={startMutation.isPending}
                onClick={() => handleStart("PRACTICE", s.slug)}
                className="pop cta group flex flex-col justify-between rounded-3xl bg-white/10 p-6 text-left transition hover:bg-white/15 disabled:opacity-50"
                style={{ animationDelay: `${idx * 45}ms` }}
              >
                <div>
                  <div className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-butter/15 text-2xl">
                    {s.emoji}
                  </div>
                  <p
                    className="pick font-display mb-1.5 text-xl font-black text-butter"
                    style={{ fontStretch: "105%" }}
                  >
                    {s.title}
                  </p>
                  <p className="text-sm leading-relaxed text-blush/85">{s.description}</p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
                  <span className="text-xs font-semibold text-pink">
                    Yappr talks first
                  </span>
                  <span className="rounded-full bg-butter px-3 py-1 text-xs font-bold text-ink">
                    Practice &rarr;
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
