"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { api } from "~/trpc/react";
import { Paywall } from "~/components/Paywall";
import type { PaywallReason } from "~/components/Paywall";
import { PLANS } from "~/lib/plans";
import { LEARN_PATH, getStepBySlug, getStepIndex } from "~/lib/learn-path";
import { getScenarioBySlug } from "~/lib/scenarios";
import { parseFeedbackDetails } from "~/lib/feedback-parser";
import { getVoice } from "~/lib/languages";

function MicIcon() {
  return (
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
      <rect x="9" y="2.5" width="6" height="12" rx="3" />
      <path d="M5 11.5a7 7 0 0 0 14 0M12 18.5v3" />
    </svg>
  );
}

function formatPractisedWhen(dateInput: Date | string, durationSeconds: number) {
  const date = new Date(dateInput);
  const now = new Date();
  const isSameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();

  const when = isSameDay
    ? "today"
    : isYesterday
      ? "yesterday"
      : date.toLocaleDateString("en-US", { month: "short", day: "numeric" });

  if (durationSeconds <= 0) return `practised ${when}`;
  if (durationSeconds < 60) return `practised ${when} for ${durationSeconds} seconds`;
  const mins = Math.max(1, Math.round(durationSeconds / 60));
  return `practised ${when} for ${mins} ${mins === 1 ? "minute" : "minutes"}`;
}

function formatScoreDelta(
  current: number,
  previous: number | undefined,
  lowerIsBetter = false,
): string | null {
  if (previous === undefined) return null;
  const diff = current - previous;
  if (diff === 0) return "Same as last time";
  if (lowerIsBetter) {
    return diff < 0
      ? `${Math.abs(diff)} fewer than last time`
      : `${diff} more than last time`;
  }
  return diff > 0
    ? `${diff} more than last time`
    : `${Math.abs(diff)} less than last time`;
}

export default function ConversationPage() {
  return (
    <Suspense>
      <ConversationContent />
    </Suspense>
  );
}

function ConversationContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [paywallReason, setPaywallReason] = useState<PaywallReason | null>(null);
  const [practisedCards, setPractisedCards] = useState<Record<number, boolean>>({});
  const [recordingCardIdx, setRecordingCardIdx] = useState<number | null>(null);
  const [playingCardIdx, setPlayingCardIdx] = useState<number | null>(null);
  const [showTranscript, setShowTranscript] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);

  const practiceSectionRef = useRef<HTMLElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ttsCacheRef = useRef<Map<string, string>>(new Map());

  const userQuery = api.user.me.useQuery();
  const conversationQuery = api.conversation.get.useQuery(
    { id: params.id },
    {
      enabled: !!params.id,
      refetchInterval: (query) => {
        const data = query.state.data;
        const userMsgCount =
          data?.messages.filter((m) => m.role === "USER").length ?? 0;
        if (data && data.status === "ENDED" && !data.feedback && userMsgCount >= 2) {
          return 2000;
        }
        return false;
      },
    },
  );

  const conversation = conversationQuery.data;
  const feedback = conversation?.feedback;
  const previousFeedback = conversation?.previousFeedback;
  const messages = conversation?.messages ?? [];
  const user = userQuery.data;
  const noMinutesLeft = user ? user.secondsRemaining <= 0 || !user.planActive : false;

  // Auto-open paywall if redirected with ?paywall=...
  const paywallParam = searchParams.get("paywall") as PaywallReason | null;
  const autoOpenedRef = useRef(false);
  useEffect(() => {
    if (!paywallParam || !feedback || autoOpenedRef.current) return;
    autoOpenedRef.current = true;
    const timer = setTimeout(() => setPaywallReason(paywallParam), 1500);
    return () => clearTimeout(timer);
  }, [paywallParam, feedback]);

  // Cleanup audio & mic on unmount
  useEffect(() => {
    const cache = ttsCacheRef.current;
    return () => {
      audioRef.current?.pause();
      streamRef.current?.getTracks().forEach((t) => t.stop());
      cache.forEach((url) => URL.revokeObjectURL(url));
      cache.clear();
    };
  }, []);

  const playPhrase = useCallback(
    async (text: string, langCode: string, idx: number) => {
      if (typeof window === "undefined" || !text.trim()) return;
      audioRef.current?.pause();
      setPlayingCardIdx(idx);

      const cacheKey = `${langCode}:${text}`;
      const playUrl = (url: string) => {
        const audio = new Audio(url);
        audioRef.current = audio;
        audio.onended = () => setPlayingCardIdx(null);
        audio.onerror = () => setPlayingCardIdx(null);
        audio.play().catch(() => setPlayingCardIdx(null));
      };

      const cached = ttsCacheRef.current.get(cacheKey);
      if (cached) {
        playUrl(cached);
        return;
      }

      try {
        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, language: langCode }),
        });
        if (res.ok) {
          const blob = await res.blob();
          const url = URL.createObjectURL(blob);
          ttsCacheRef.current.set(cacheKey, url);
          playUrl(url);
          return;
        }
      } catch {
        // fall through to browser speechSynthesis
      }

      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = getVoice(langCode);
        utter.onend = () => setPlayingCardIdx(null);
        utter.onerror = () => setPlayingCardIdx(null);
        window.speechSynthesis.speak(utter);
      } else {
        setPlayingCardIdx(null);
      }
    },
    [],
  );

  const toggleDrillRecording = useCallback(
    async (idx: number) => {
      setMicError(null);
      if (recordingCardIdx === idx) {
        recorderRef.current?.stop();
        streamRef.current?.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        recorderRef.current = null;
        setRecordingCardIdx(null);
        setPractisedCards((prev) => ({ ...prev, [idx]: true }));
        return;
      }

      if (recordingCardIdx !== null) {
        recorderRef.current?.stop();
        streamRef.current?.getTracks().forEach((t) => t.stop());
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;
        const recorder = new MediaRecorder(stream);
        recorderRef.current = recorder;
        recorder.start();
        setRecordingCardIdx(idx);
      } catch {
        setMicError(
          "Microphone access is blocked. Allow mic permission in your browser to practise.",
        );
      }
    },
    [recordingCardIdx],
  );

  if (conversationQuery.isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FFEDF3] text-[#3B0A1E]">
        Loading...
      </div>
    );
  }

  if (!conversation) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#FFEDF3] text-[#3B0A1E]">
        <p className="font-display text-xl font-bold">Conversation not found</p>
        <Link
          href="/history"
          className="rounded-full bg-[#3B0A1E] px-5 py-2 text-sm font-bold text-white"
        >
          Back to History
        </Link>
      </div>
    );
  }

  const userMessageCount = messages.filter((m) => m.role === "USER").length;
  const isGenerating =
    conversation.status === "ENDED" && !feedback && userMessageCount >= 2;
  const skippedFeedback =
    conversation.status === "ENDED" && !feedback && userMessageCount < 2;

  const isLearnMode = conversation.mode === "LEARN";
  const step = isLearnMode ? getStepBySlug(conversation.scenario) : null;
  const stepIdx = isLearnMode ? getStepIndex(conversation.scenario) : -1;
  const nextStep =
    isLearnMode && stepIdx >= 0 && stepIdx < LEARN_PATH.length - 1
      ? LEARN_PATH[stepIdx + 1]
      : null;
  const passScore = step?.passScore ?? 70;
  const stepPassed = feedback ? feedback.overallScore >= passScore : false;

  const scenarioObj = !isLearnMode
    ? getScenarioBySlug(conversation.scenario)
    : null;
  const scenarioTitle =
    step?.title ??
    scenarioObj?.title ??
    conversation.scenario.replace(/-/g, " ");

  const details = feedback ? parseFeedbackDetails(feedback.improvedAnswer) : null;
  const improvements = details?.improvements ?? [];
  const wins = details?.wins ?? [];
  const doneCount = improvements.filter((_, i) => practisedCards[i]).length;

  const scoreRows = feedback
    ? [
        {
          label: "Fluency",
          value: feedback.fluencyScore,
          delta: formatScoreDelta(
            feedback.fluencyScore,
            previousFeedback?.fluencyScore,
          ),
        },
        {
          label: "Grammar",
          value: feedback.grammarScore,
          delta: formatScoreDelta(
            feedback.grammarScore,
            previousFeedback?.grammarScore,
          ),
        },
        {
          label: "Clarity",
          value: feedback.clarityScore,
          delta: formatScoreDelta(
            feedback.clarityScore,
            previousFeedback?.clarityScore,
          ),
        },
        {
          label: "Filler words",
          value: feedback.fillerWordCount,
          delta: formatScoreDelta(
            feedback.fillerWordCount,
            previousFeedback?.fillerWordCount,
            true,
          ),
        },
      ]
    : [];

  return (
    <div className="yappr-focus-light min-h-screen bg-[#FFEDF3] text-[#3B0A1E]">
      {paywallReason && (
        <Paywall reason={paywallReason} onClose={() => setPaywallReason(null)} />
      )}

      {/* Top bar */}
      <header className="mx-auto flex w-full max-w-[1120px] items-center justify-between px-6 py-6">
        <Link
          href="/history"
          className="plain inline-flex items-center gap-1.5 text-sm font-semibold text-[#3B0A1E] no-underline"
        >
          &lt; History
        </Link>
        <Link
          href="/dashboard"
          className="font-display text-xl font-black tracking-tight text-[#3B0A1E] no-underline"
        >
          Yappr
        </Link>
      </header>

      <main className="mx-auto flex w-full max-w-[1120px] flex-col gap-14 px-6 pb-20 pt-2">
        {/* Loading feedback */}
        {isGenerating && (
          <div className="pop rounded-[28px] bg-white p-10 text-center shadow-sm">
            <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-2 border-[#D4220E] border-t-transparent" />
            <p className="font-display text-xl font-black text-[#3B0A1E]">
              Generating your feedback...
            </p>
            <p className="mt-1 text-sm text-[#3B0A1E]/70">
              This usually takes a few seconds
            </p>
          </div>
        )}

        {/* Skipped feedback (< 2 user replies) */}
        {skippedFeedback && (
          <div className="pop rounded-[28px] bg-white p-10 text-center shadow-sm">
            <h1 className="font-display m-0 text-3xl font-black text-[#3B0A1E]">
              Session ended early
            </h1>
            <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[#3B0A1E]/80">
              Say at least 2 replies in a session so Yappr can score your fluency,
              grammar, and clarity.
            </p>
            <button
              type="button"
              onClick={() =>
                router.push(`/coach?tab=${isLearnMode ? "learn" : "practice"}`)
              }
              className="cta mt-6 rounded-full bg-[#3B0A1E] px-7 py-3 text-sm font-bold text-white"
            >
              Try again &rarr;
            </button>
          </div>
        )}

        {feedback && details && (
          <>
            {/* Hero 2-column grid */}
            <section className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[1.05fr_0.95fr]">
              {/* Left: headline, summary, actions */}
              <div className="flex flex-col items-start">
                <p className="m-0 text-sm font-medium text-[#3B0A1E]/80">
                  {scenarioTitle},{" "}
                  {formatPractisedWhen(
                    conversation.startedAt,
                    conversation.durationSeconds,
                  )}
                </p>

                <h1
                  className="font-display mt-3 mb-0 font-black leading-[0.96] tracking-[-0.02em] text-[#3B0A1E]"
                  style={{
                    fontStretch: "100%",
                    fontSize: "clamp(38px, 4.8vw, 58px)",
                    textWrap: "balance",
                  }}
                >
                  {details.headline ?? "You got through it"}
                </h1>

                <p className="mt-5 max-w-lg text-[16px] leading-relaxed text-[#3B0A1E]/85">
                  {feedback.summary}
                </p>

                <div className="mt-7 flex w-full flex-wrap items-center gap-3 md:w-auto">
                  {improvements.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        practiceSectionRef.current?.scrollIntoView({
                          behavior: "smooth",
                        })
                      }
                      className="cta inline-flex min-h-[56px] w-full items-center justify-center gap-2 rounded-full bg-[#3B0A1E] px-6 py-3 text-sm font-bold text-white md:min-h-0 md:w-auto"
                    >
                      <MicIcon />
                      Practise the changes
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      router.push(
                        `/coach?tab=${isLearnMode ? "learn" : "practice"}`,
                      )
                    }
                    className="cta min-h-[56px] w-full rounded-full border border-[#3B0A1E]/40 bg-transparent px-6 py-3 text-sm font-bold text-[#3B0A1E] hover:bg-[#3B0A1E]/5 md:min-h-0 md:w-auto"
                  >
                    Do it again
                  </button>
                </div>
              </div>

              {/* Right: Yellow Your scores card */}
              <div className="rounded-[28px] bg-[#FFD64A] p-7 text-[#3B0A1E] shadow-sm sm:p-8">
                <p className="m-0 mb-5 text-sm font-semibold text-[#3B0A1E]/80">
                  Your scores
                </p>
                <div className="flex flex-col gap-5">
                  {scoreRows.map((row) => (
                    <div
                      key={row.label}
                      className="flex items-center justify-between gap-4"
                    >
                      <div>
                        <p className="font-display m-0 text-2xl font-black leading-tight text-[#3B0A1E]">
                          {row.label}
                        </p>
                        {row.delta && (
                          <p className="m-0 mt-0.5 text-xs font-medium text-[#3B0A1E]/75">
                            {row.delta}
                          </p>
                        )}
                      </div>
                      <span className="font-display text-3xl font-black text-[#D4220E]">
                        {row.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* LEARN mode step completion banner */}
            {isLearnMode && (
              <section className="rounded-[24px] bg-white p-6 shadow-sm">
                {stepPassed ? (
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="font-display m-0 text-lg font-black text-[#3B0A1E]">
                        Lesson complete!
                      </p>
                      <p className="m-0 mt-0.5 text-sm text-[#3B0A1E]/75">
                        {nextStep
                          ? `Next up: ${nextStep.title}`
                          : "You completed all lessons! Try Practice mode next."}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => router.push("/coach")}
                      className="cta w-full rounded-full bg-[#3B0A1E] px-6 py-2.5 text-sm font-bold text-white md:w-auto"
                    >
                      {nextStep ? "Continue learning" : "Go to Practice"}
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <p className="m-0 text-sm font-semibold text-[#3B0A1E]">
                      Score {passScore}+ overall to unlock the next lesson.
                    </p>
                    <button
                      type="button"
                      onClick={() => router.push("/coach")}
                      className="cta w-full rounded-full bg-[#D4220E] px-6 py-2.5 text-sm font-bold text-white md:w-auto"
                    >
                      Try lesson again
                    </button>
                  </div>
                )}
              </section>
            )}

            {/* Paywall if 0 seconds */}
            {noMinutesLeft && (
              <section className="rounded-[24px] border-2 border-[#D4220E]/30 bg-white p-6 text-center shadow-sm">
                <p className="m-0 font-bold text-[#3B0A1E]">
                  Keep practising: get {PLANS.WEEK_PASS.minutes} minutes for{" "}
                  {PLANS.WEEK_PASS.priceLabel}
                </p>
                <p className="m-0 mt-1 text-sm text-[#3B0A1E]/75">
                  All scenarios, score cards, and conversation history included.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setPaywallReason(
                      user?.planActive ? "out_of_minutes" : "plan_expired",
                    )
                  }
                  className="cta mt-4 rounded-full bg-[#D4220E] px-6 py-2.5 text-sm font-bold text-white"
                >
                  Get Week Pass
                </button>
              </section>
            )}

            {/* Say these two again */}
            {improvements.length > 0 && (
              <section ref={practiceSectionRef} className="flex flex-col gap-5">
                <div className="flex items-baseline justify-between gap-4">
                  <h2 className="font-display m-0 text-2xl font-black text-[#3B0A1E] sm:text-3xl">
                    {improvements.length === 1
                      ? "Say this again"
                      : improvements.length === 2
                        ? "Say these two again"
                        : "Say these again"}
                  </h2>
                  <span className="text-sm font-semibold text-[#3B0A1E]/75">
                    {doneCount} of {improvements.length} done
                  </span>
                </div>

                {micError && (
                  <p className="m-0 text-sm font-medium text-[#D4220E]">
                    {micError}
                  </p>
                )}

                <div className="flex flex-col gap-5">
                  {improvements.map((item, idx) => {
                    const isRec = recordingCardIdx === idx;
                    const isDone = !!practisedCards[idx];
                    const isPlaying = playingCardIdx === idx;
                    return (
                      <div
                        key={idx}
                        className="grid grid-cols-1 items-center gap-6 rounded-[28px] bg-white p-6 shadow-sm sm:p-8 md:grid-cols-[1fr_1.35fr_auto]"
                      >
                        {/* You said */}
                        <div>
                          <p className="m-0 text-xs font-semibold text-[#3B0A1E]/60">
                            You said
                          </p>
                          <p className="m-0 mt-1 text-xl font-extrabold text-[#3B0A1E]">
                            {item.youSaid}
                          </p>
                          {item.youSaidTransliteration && (
                            <p className="m-0 mt-1 text-sm font-bold text-[#3B0A1E]">
                              {item.youSaidTransliteration}
                            </p>
                          )}
                          {item.youSaidTranslation && (
                            <p className="m-0 mt-0.5 text-sm text-[#3B0A1E]/70">
                              {item.youSaidTranslation}
                            </p>
                          )}
                        </div>

                        {/* Better */}
                        <div>
                          <p className="m-0 text-xs font-semibold text-[#3B0A1E]/60">
                            Better
                          </p>
                          <button
                            type="button"
                            onClick={() =>
                              playPhrase(
                                item.better,
                                conversation.language,
                                idx,
                              )
                            }
                            title="Listen to pronunciation"
                            className="mt-1 border-0 bg-transparent p-0 text-left text-2xl font-extrabold text-[#3B0A1E] hover:text-[#D4220E]"
                          >
                            {item.better}{" "}
                            <span className="text-xs font-semibold text-[#D4220E]">
                              {isPlaying ? "Playing..." : "Listen"}
                            </span>
                          </button>
                          {item.betterTransliteration && (
                            <p className="m-0 mt-1 text-sm font-bold text-[#3B0A1E]">
                              {item.betterTransliteration}
                            </p>
                          )}
                          {item.betterTranslation && (
                            <p className="m-0 mt-0.5 text-sm text-[#3B0A1E]/70">
                              {item.betterTranslation}
                            </p>
                          )}
                          <p className="m-0 mt-3 text-sm leading-relaxed text-[#3B0A1E]/80">
                            {item.reason}
                          </p>
                        </div>

                        {/* Mouth drill button */}
                        <div className="flex flex-col items-center justify-center">
                          <button
                            type="button"
                            onClick={() => toggleDrillRecording(idx)}
                            aria-label={
                              isRec
                                ? "Stop recording"
                                : "Tap and say it"
                            }
                            className={`mouth relative flex items-center justify-center border-0 bg-transparent p-1 ${
                              isRec ? "scale-105" : ""
                            }`}
                          >
                            <svg
                              width="148"
                              height="84"
                              viewBox="0 0 220 120"
                              aria-hidden="true"
                            >
                              <path
                                d="M8,60 C46,16 84,14 110,28 C136,14 174,16 212,60 C174,104 136,108 110,108 C84,108 46,104 8,60 Z"
                                fill="#D4220E"
                              />
                              <path
                                d="M44,60 C72,44 148,44 176,60 C148,84 72,84 44,60 Z"
                                fill="#3B0A1E"
                              />
                              <path
                                d="M74,73 Q110,58 146,73 Q110,83 74,73 Z"
                                fill="#FFB0CE"
                              />
                            </svg>
                            <span
                              className={`absolute flex h-8 w-8 items-center justify-center rounded-full ${
                                isRec
                                  ? "animate-pulse bg-[#FFD64A] text-[#3B0A1E]"
                                  : isDone
                                    ? "bg-[#FFD64A] text-[#3B0A1E]"
                                    : "text-white"
                              }`}
                            >
                              {isDone && !isRec ? (
                                <svg
                                  width="16"
                                  height="16"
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
                              ) : (
                                <MicIcon />
                              )}
                            </span>
                          </button>
                          <span className="mt-1.5 text-xs font-bold text-[#3B0A1E]">
                            {isRec
                              ? "Listening... Tap to stop"
                              : isDone
                                ? "Done!"
                                : "Tap and say it"}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* What you did well */}
            {wins.length > 0 && (
              <section className="flex flex-col gap-5">
                <h2 className="font-display m-0 text-2xl font-black text-[#3B0A1E] sm:text-3xl">
                  What you did well
                </h2>
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                  {wins.map((win, idx) => (
                    <div
                      key={idx}
                      className="rounded-[24px] bg-[#A5DAF2] p-6 text-[#3B0A1E]"
                    >
                      <p className="m-0 text-xl font-extrabold text-[#3B0A1E]">
                        {win.phrase}
                      </p>
                      <p className="m-0 mt-2 text-sm leading-relaxed text-[#3B0A1E]/85">
                        {win.note}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}

        {/* The whole conversation */}
        {messages.length > 0 && (
          <section className="flex flex-col gap-5">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="font-display m-0 text-2xl font-black text-[#3B0A1E] sm:text-3xl">
                The whole conversation
              </h2>
              <button
                type="button"
                onClick={() => setShowTranscript((v) => !v)}
                className="plain border-0 bg-transparent text-sm font-bold text-[#3B0A1E] underline underline-offset-4"
              >
                {showTranscript ? "Hide it" : "Read it"}
              </button>
            </div>

            {showTranscript && (
              <div className="pop flex flex-col gap-4 rounded-[28px] bg-white p-6 shadow-sm">
                {messages.map((m) => {
                  const isUser = m.role === "USER";
                  return (
                    <div
                      key={m.id}
                      className={`flex max-w-[85%] flex-col gap-1 ${
                        isUser ? "items-end self-end" : "items-start self-start"
                      }`}
                    >
                      <span className="text-xs font-bold text-[#3B0A1E]/60">
                        {isUser ? "You" : "Yappr"}
                      </span>
                      <div
                        className={
                          isUser
                            ? "rounded-[22px_22px_4px_22px] bg-[#FFD64A] px-5 py-3 text-sm font-semibold text-[#3B0A1E]"
                            : "rounded-[22px_22px_22px_4px] bg-[#FFEDF3] px-5 py-3 text-sm font-semibold text-[#3B0A1E]"
                        }
                      >
                        <p className="m-0">{m.content}</p>
                        {!isUser && m.translation && (
                          <p className="m-0 mt-1 text-xs font-medium text-[#3B0A1E]/70">
                            {m.translation}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
