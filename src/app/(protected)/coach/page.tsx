"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "~/trpc/react";
import { Paywall } from "~/components/Paywall";
import type { PaywallReason } from "~/components/Paywall";
import { LEARN_PATH } from "~/lib/learn-path";
import { getLanguageName, getVoice } from "~/lib/languages";

type Tab = "learn" | "practice";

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
    return (
      <div className="flex min-h-screen flex-col bg-ink text-stone-100">
        {paywallReason && (
          <Paywall reason={paywallReason} onClose={() => setPaywallReason(null)} />
        )}

        <header className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <span className="font-display text-lg font-bold text-pink">Yappr</span>
          <span className={`font-mono text-lg font-bold ${secondsLeft <= 60 ? "text-lip" : "text-butter"}`}>
            {formatTime(secondsLeft)}
          </span>
        </header>

        {showLowBanner && secondsLeft > 0 && secondsLeft <= 60 && (
          <div className="flex items-center justify-center gap-3 bg-lip/20 px-4 py-2">
            <span className="text-sm font-medium text-lip">1 minute left</span>
            <button
              onClick={() => setPaywallReason("low_balance")}
              className="rounded-full bg-lip px-3 py-1 text-xs font-semibold text-white"
            >
              Get more minutes
            </button>
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 py-4">
          {messages.map((m, i) => (
            <div key={i} className={`mb-3 ${m.role === "USER" ? "text-right" : "text-left"}`}>
              <span className="mb-0.5 block text-xs font-medium text-stone-500">
                {m.role === "USER" ? "You" : "Tutor"}
              </span>
              <span
                className={`inline-block max-w-[85%] rounded-2xl px-4 py-2 text-sm ${
                  m.role === "USER"
                    ? "bg-lip/20 text-stone-200"
                    : "bg-white/10 text-stone-300"
                }`}
              >
                {m.content}
              </span>
              {m.role === "AGENT" && m.translation && (
                <div className="mt-1">
                  <button
                    onClick={() =>
                      setShowTranslation((prev) => ({ ...prev, [i]: !prev[i] }))
                    }
                    className="text-xs text-stone-500 hover:text-stone-300"
                  >
                    {showTranslation[i] ? "Hide translation" : "Show translation"}
                  </button>
                  {showTranslation[i] && (
                    <p className="mt-0.5 text-xs text-stone-400 italic">
                      {m.translation}
                    </p>
                  )}
                </div>
              )}
            </div>
          ))}
          {isSending && (
            <div className="mb-3 text-center">
              <div className="mx-auto h-5 w-5 animate-spin rounded-full border-2 border-butter border-t-transparent" />
            </div>
          )}
          <div ref={transcriptEndRef} />
        </div>

        {/* Controls */}
        <div className="border-t border-white/10 bg-ink/80 p-4 backdrop-blur">
          {micError && (
            <p className="mb-2 text-center text-sm text-lip">{micError}</p>
          )}
          <div className="flex items-center justify-center gap-4">
            {isRecording ? (
              <button
                onClick={stopRecording}
                className="cta flex items-center gap-2 rounded-full bg-lip px-6 py-3 font-semibold text-white"
              >
                <span className="h-3 w-3 animate-pulse rounded-full bg-white" />
                Stop {formatTime(recordingTime)}
              </button>
            ) : (
              <button
                onClick={startRecording}
                disabled={isSending || isSpeaking}
                className="cta rounded-full bg-butter px-6 py-3 font-semibold text-ink disabled:opacity-50"
              >
                {isSpeaking ? "Listening..." : "Record"}
              </button>
            )}
            <button
              onClick={() => handleEndConversation(false)}
              disabled={endMutation.isPending}
              className="cta rounded-full bg-white/10 px-6 py-3 font-semibold text-stone-200"
            >
              End
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Selection UI (Learn / Practice tabs)
  return (
    <div className="min-h-screen bg-ink text-stone-100">
      {paywallReason && (
        <Paywall reason={paywallReason} onClose={() => setPaywallReason(null)} />
      )}

      <header className="flex items-center justify-between border-b border-white/10 px-4 py-4 sm:px-8">
        <button
          onClick={() => router.push("/dashboard")}
          className="text-sm text-stone-400 hover:text-stone-200"
        >
          &larr; Dashboard
        </button>
        <span className="font-display text-lg font-bold text-pink">Speaking Coach</span>
        <div className="w-16" />
      </header>

      {user && (
        <div className="border-b border-white/10 px-4 py-2 text-center text-sm text-stone-400">
          Learning {getLanguageName(user.targetLanguage ?? "")}
          {" "}&middot;{" "}
          {user.level.charAt(0) + user.level.slice(1).toLowerCase()}
          {" "}&middot;{" "}
          <button
            onClick={() => router.push("/settings")}
            className="text-butter hover:underline"
          >
            Change
          </button>
        </div>
      )}

      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-8">
        {/* Tabs */}
        <div className="mb-8 flex gap-1 rounded-full bg-white/5 p-1">
          <button
            onClick={() => setTab("learn")}
            className={`flex-1 rounded-full py-2.5 text-sm font-semibold transition ${
              tab === "learn" ? "bg-butter text-ink" : "text-stone-400 hover:text-stone-200"
            }`}
          >
            Learn
          </button>
          <button
            onClick={() => setTab("practice")}
            className={`flex-1 rounded-full py-2.5 text-sm font-semibold transition ${
              tab === "practice" ? "bg-butter text-ink" : "text-stone-400 hover:text-stone-200"
            }`}
          >
            Practice
          </button>
        </div>

        {tab === "learn" && (
          <div className="space-y-2">
            {LEARN_PATH.map((step, idx) => {
              const unlocked = isStepUnlocked(idx);
              const completed = isStepCompleted(step.slug);
              const score = getStepScore(step.slug);

              return (
                <button
                  key={step.slug}
                  disabled={!unlocked || startMutation.isPending}
                  onClick={() => handleStart("LEARN", step.slug)}
                  className={`flex w-full items-center gap-4 rounded-xl p-4 text-left transition ${
                    unlocked
                      ? "bg-white/5 hover:bg-white/10"
                      : "cursor-not-allowed bg-white/[0.02] opacity-50"
                  }`}
                >
                  <div
                    className={`flex h-10 w-10 flex-none items-center justify-center rounded-full text-sm font-bold ${
                      completed
                        ? "bg-green-500/20 text-green-400"
                        : unlocked
                          ? "bg-butter/20 text-butter"
                          : "bg-white/5 text-stone-600"
                    }`}
                  >
                    {completed ? "\u2713" : idx + 1}
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold text-stone-100">{step.title}</p>
                    <p className="text-sm text-stone-400">{step.goal}</p>
                  </div>
                  {score !== null && (
                    <span className="font-display text-xl font-bold text-butter">
                      {score}
                    </span>
                  )}
                  {!unlocked && (
                    <span className="text-xs text-stone-600">Locked</span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {tab === "practice" && (
          <div className="grid gap-3 sm:grid-cols-2">
            {scenarios.map((s) => (
              <button
                key={s.slug}
                disabled={startMutation.isPending}
                onClick={() => handleStart("PRACTICE", s.slug)}
                className="group rounded-xl bg-white/5 p-5 text-left transition hover:bg-white/10 disabled:opacity-50"
              >
                <div className="mb-2 text-2xl">{s.emoji}</div>
                <p className="mb-1 font-semibold text-stone-100">{s.title}</p>
                <p className="text-sm text-stone-400">{s.description}</p>
              </button>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
