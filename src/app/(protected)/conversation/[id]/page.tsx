"use client";

import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { toPng } from "html-to-image";
import { api } from "~/trpc/react";
import { Paywall } from "~/components/Paywall";
import type { PaywallReason } from "~/components/Paywall";
import { PLANS } from "~/lib/plans";
import { LEARN_PATH, getStepBySlug, getStepIndex } from "~/lib/learn-path";

function ScoreRing({
  label,
  score,
  color,
}: {
  label: string;
  score: number;
  color: string;
}) {
  const circumference = 2 * Math.PI * 40;
  const offset = circumference - (score / 100) * circumference;

  return (
    <div className="flex flex-col items-center">
      <svg width="96" height="96" viewBox="0 0 96 96">
        <circle cx="48" cy="48" r="40" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="6" />
        <circle
          cx="48" cy="48" r="40" fill="none" stroke={color} strokeWidth="6"
          strokeDasharray={circumference} strokeDashoffset={offset}
          strokeLinecap="round" transform="rotate(-90 48 48)"
          className="transition-[stroke-dashoffset] duration-1000"
        />
        <text x="48" y="48" textAnchor="middle" dominantBaseline="central"
          className="fill-stone-100 font-display text-xl font-bold"
        >
          {score}
        </text>
      </svg>
      <span className="mt-1 text-xs font-medium text-stone-400">{label}</span>
    </div>
  );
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
  const scoreCardRef = useRef<HTMLDivElement>(null);
  const [paywallReason, setPaywallReason] = useState<PaywallReason | null>(null);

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
  const messages = conversation?.messages ?? [];
  const user = userQuery.data;
  const noMinutesLeft = user ? user.secondsRemaining <= 0 || !user.planActive : false;

  // Auto-open paywall
  const paywallParam = searchParams.get("paywall") as PaywallReason | null;
  const autoOpenedRef = useRef(false);
  useEffect(() => {
    if (!paywallParam || !feedback || autoOpenedRef.current) return;
    autoOpenedRef.current = true;
    const timer = setTimeout(() => setPaywallReason(paywallParam), 1500);
    return () => clearTimeout(timer);
  }, [paywallParam, feedback]);

  const handleShare = useCallback(async () => {
    if (!scoreCardRef.current) return;
    try {
      const dataUrl = await toPng(scoreCardRef.current, {
        backgroundColor: "#3B0A1E",
        pixelRatio: 2,
      });
      const link = document.createElement("a");
      link.download = `yappr-score-${params.id.slice(0, 8)}.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error("Failed to generate image:", err);
    }
  }, [params.id]);

  if (conversationQuery.isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ink text-stone-400">
        Loading...
      </div>
    );
  }

  if (!conversation) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ink text-stone-400">
        Conversation not found
      </div>
    );
  }

  const userMessageCount = messages.filter((m) => m.role === "USER").length;
  const isGenerating =
    conversation.status === "ENDED" && !feedback && userMessageCount >= 2;
  const skippedFeedback =
    conversation.status === "ENDED" && !feedback && userMessageCount < 2;

  // LEARN mode: check step completion
  const isLearnMode = conversation.mode === "LEARN";
  const step = isLearnMode ? getStepBySlug(conversation.scenario) : null;
  const stepIdx = isLearnMode ? getStepIndex(conversation.scenario) : -1;
  const nextStep = isLearnMode && stepIdx >= 0 && stepIdx < LEARN_PATH.length - 1
    ? LEARN_PATH[stepIdx + 1]
    : null;
  const passScore = step?.passScore ?? 70;
  const stepPassed = feedback ? feedback.overallScore >= passScore : false;

  return (
    <div className="yappr-focus-dark min-h-screen bg-ink text-white">
      {paywallReason && (
        <Paywall reason={paywallReason} onClose={() => setPaywallReason(null)} />
      )}

      <header className="flex items-center justify-between border-b border-pink/15 px-4 py-4 sm:px-8">
        <button
          onClick={() => router.push("/dashboard")}
          className="cta rounded-full bg-white/10 px-4 py-1.5 text-sm font-semibold text-pink transition hover:bg-white/20 hover:text-white"
        >
          &larr; Dashboard
        </button>
        <span className="font-display text-xl font-black tracking-tight text-butter">
          Yappr
        </span>
        <div className="w-24" />
      </header>

      <main className="mx-auto max-w-2xl px-4 py-8 sm:px-8">
        <h2
          className="say mb-1 font-display text-3xl font-black capitalize text-white"
          style={{ fontStretch: "110%" }}
        >
          {conversation.scenario.replace(/-/g, " ")}
        </h2>
        <p className="mb-8 flex items-center gap-2 text-sm font-medium text-pink">
          <span className="rounded-full bg-pink/15 px-2.5 py-0.5 text-xs font-bold text-pink">
            {conversation.mode === "LEARN" ? "Learn" : "Practice"}
          </span>
          {conversation.durationSeconds > 0 && (
            <span>
              &middot; {Math.floor(conversation.durationSeconds / 60)}m{" "}
              {conversation.durationSeconds % 60}s
            </span>
          )}
          <span>&middot; {conversation.language.toUpperCase()}</span>
        </p>

        {/* Loading feedback */}
        {isGenerating && (
          <div className="pop mb-8 rounded-3xl bg-white/10 p-8 text-center">
            <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-2 border-butter border-t-transparent" />
            <p className="font-display text-lg font-bold text-butter">
              Generating your feedback...
            </p>
            <p className="mt-1 text-xs text-pink/80">
              This usually takes a few seconds
            </p>
          </div>
        )}

        {/* Skipped feedback (< 2 user replies) */}
        {skippedFeedback && (
          <div className="pop mb-8 rounded-3xl bg-white/10 p-7 text-center">
            <p className="font-display text-xl font-black text-butter">
              Session ended early
            </p>
            <p className="mt-2 text-sm text-blush/90">
              Say at least 2 replies in a session so Yappr can score your fluency,
              grammar, and clarity.
            </p>
            <button
              onClick={() => router.push("/coach")}
              className="cta mt-5 rounded-full bg-butter px-6 py-2.5 font-display text-sm font-bold text-ink"
            >
              Try again &rarr;
            </button>
          </div>
        )}

        {/* Score card */}
        {feedback && (
          <>
            <div
              ref={scoreCardRef}
              className="pop mb-6 rounded-3xl bg-white/10 p-7 backdrop-blur"
            >
              <div className="mb-6 text-center">
                <p className="text-xs font-bold uppercase tracking-widest text-pink">
                  Overall Score
                </p>
                <p
                  className="score font-display text-7xl font-black text-butter"
                  style={{ fontStretch: "120%" }}
                >
                  {feedback.overallScore}
                </p>
              </div>

              <div className="mb-6 flex justify-center gap-6">
                <ScoreRing label="Fluency" score={feedback.fluencyScore} color="#A5DAF2" />
                <ScoreRing label="Grammar" score={feedback.grammarScore} color="#FFD64A" />
                <ScoreRing label="Clarity" score={feedback.clarityScore} color="#FFB0CE" />
              </div>

              <div className="mb-4 text-center">
                <span className="text-sm text-stone-400">Filler words: </span>
                <span className="font-semibold text-lip">{feedback.fillerWordCount}</span>
              </div>

              <p className="text-center text-xs text-stone-600">
                yappr.app &mdash; AI Speaking Coach
              </p>
            </div>

            {/* Share */}
            <div className="mb-8 text-center">
              <button
                onClick={handleShare}
                className="cta rounded-full bg-white/10 px-5 py-2 text-sm font-medium text-stone-200 transition hover:bg-white/20"
              >
                Share score card
              </button>
            </div>

            {/* LEARN mode: step complete or retry (C14) */}
            {isLearnMode && (
              <div className="mb-8 rounded-2xl bg-white/5 p-5 text-center">
                {stepPassed ? (
                  <>
                    <p className="mb-2 text-lg font-bold text-green-400">
                      Step complete!
                    </p>
                    {nextStep ? (
                      <>
                        <p className="mb-3 text-sm text-stone-400">
                          Next: {nextStep.title}
                        </p>
                        <button
                          onClick={() => router.push("/coach")}
                          className="cta rounded-full bg-butter px-6 py-2.5 font-semibold text-ink"
                        >
                          Continue learning
                        </button>
                      </>
                    ) : (
                      <p className="text-sm text-stone-400">
                        You&apos;ve completed all steps! Try Practice mode for more.
                      </p>
                    )}
                  </>
                ) : (
                  <>
                    <p className="mb-2 text-sm text-stone-400">
                      Score {passScore}+ to unlock the next step
                    </p>
                    <button
                      onClick={() => router.push("/coach")}
                      className="cta rounded-full bg-lip px-6 py-2.5 font-semibold text-white"
                    >
                      Try again
                    </button>
                  </>
                )}
              </div>
            )}

            {/* Paywall if 0 seconds */}
            {noMinutesLeft && (
              <div className="mb-8 rounded-2xl bg-lip/10 p-5 text-center ring-2 ring-lip/40">
                <p className="mb-1 font-semibold text-stone-100">
                  Keep practising: get {PLANS.WEEK_PASS.minutes} minutes for{" "}
                  {PLANS.WEEK_PASS.priceLabel}
                </p>
                <p className="mb-4 text-sm text-stone-400">
                  All scenarios, score cards, and conversation history included.
                </p>
                <button
                  onClick={() =>
                    setPaywallReason(user?.planActive ? "out_of_minutes" : "plan_expired")
                  }
                  className="cta rounded-full bg-lip px-6 py-2.5 font-semibold text-white"
                >
                  Get Week Pass
                </button>
              </div>
            )}

            {/* Coaching tips */}
            <section className="mb-8">
              <h3 className="mb-3 font-display text-lg font-bold text-sky">Coaching tips</h3>
              <div className="rounded-xl bg-white/5 p-5 text-sm leading-relaxed text-stone-300">
                {feedback.summary}
              </div>
            </section>

            {/* Improved answer */}
            <section className="mb-8">
              <h3 className="mb-3 font-display text-lg font-bold text-butter">
                How to say it better
              </h3>
              <div className="rounded-xl bg-white/5 p-5 text-sm leading-relaxed text-stone-300 italic">
                &ldquo;{feedback.improvedAnswer}&rdquo;
              </div>
            </section>
          </>
        )}

        {/* Transcript */}
        {messages.length > 0 && (
          <section>
            <h3 className="mb-3 font-display text-lg font-bold text-pink">
              Full transcript
            </h3>
            <div className="flex flex-col gap-4 rounded-3xl bg-white/10 p-5">
              {messages.map((m) => {
                const isUser = m.role === "USER";
                return (
                  <div
                    key={m.id}
                    className={`flex max-w-[88%] flex-col gap-1 ${
                      isUser ? "items-end self-end" : "items-start self-start"
                    }`}
                  >
                    <span className="text-xs font-semibold text-pink">
                      {isUser ? "You" : "Yappr"}
                    </span>
                    <span
                      className={
                        isUser
                          ? "rounded-[24px_24px_4px_24px] bg-butter px-5 py-3 text-sm font-medium text-ink"
                          : "rounded-[24px_24px_24px_4px] bg-white px-5 py-3 text-sm font-medium text-ink"
                      }
                    >
                      {m.content}
                    </span>
                    {!isUser && m.translation && (
                      <p className="mt-0.5 text-xs italic text-blush/75">
                        {m.translation}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Actions */}
        <div className="mt-8 flex justify-center gap-3">
          <button
            onClick={() => router.push("/coach")}
            className="cta rounded-full bg-white/10 px-5 py-2 text-sm font-medium text-stone-200"
          >
            New conversation
          </button>
          <button
            onClick={() => router.push("/history")}
            className="cta rounded-full bg-white/10 px-5 py-2 text-sm font-medium text-stone-200"
          >
            History
          </button>
        </div>
      </main>
    </div>
  );
}
