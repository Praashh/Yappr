"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { api } from "~/trpc/react";
import { Paywall } from "~/components/Paywall";
import type { PaywallReason } from "~/components/Paywall";
import { PLANS, TRANSLATOR_RATE } from "~/lib/plans";
import { getLanguageName } from "~/lib/languages";

function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function formatDate(date: Date | string) {
  return new Date(date).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

function daysUntil(date: Date | string) {
  const diff = new Date(date).getTime() - Date.now();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

export default function DashboardPage() {
  return (
    <Suspense>
      <DashboardContent />
    </Suspense>
  );
}

function DashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { signOut } = useAuth();
  const utils = api.useUtils();
  const userQuery = api.user.me.useQuery();
  const conversationsQuery = api.conversation.list.useQuery();

  const [paywallReason, setPaywallReason] = useState<PaywallReason | null>(null);
  const [paidToast, setPaidToast] = useState(false);

  const user = userQuery.data;
  const conversations = conversationsQuery.data ?? [];

  // Redirect to onboarding if no language set
  useEffect(() => {
    if (user && !user.nativeLanguage) {
      router.push("/onboarding");
    }
  }, [user, router]);

  // Payment redirect toast
  useEffect(() => {
    if (searchParams.get("paid") !== "1") return;
    setPaidToast(true);
    const timers = [1000, 3000, 6000].map((ms) =>
      setTimeout(() => utils.user.me.invalidate(), ms),
    );
    const url = new URL(window.location.href);
    url.searchParams.delete("paid");
    window.history.replaceState({}, "", url.pathname);
    return () => timers.forEach(clearTimeout);
  }, [searchParams, utils]);

  // Dev-only: reset seconds
  const resetMutation = api.user.devResetSeconds.useMutation({
    onSuccess() {
      utils.user.me.invalidate();
    },
  });

  function getPaywallReason(): PaywallReason {
    if (!user) return "trial_ended";
    if (!user.planActive && user.planExpiresAt) return "plan_expired";
    if (user.secondsRemaining <= 0) return "out_of_minutes";
    return "trial_ended";
  }

  function getPlanLabel(): string {
    if (!user) return "";
    if (!user.planActive) return "No active plan";
    if (!user.planExpiresAt) return "Free trial";
    const days = daysUntil(user.planExpiresAt);
    if (user.secondsRemaining <= 300 && days <= 7) return "Free trial";
    return `Week Pass \u2014 expires in ${days} day${days !== 1 ? "s" : ""}`;
  }

  const progressMax = PLANS.WEEK_PASS.seconds;
  const progressPct = user
    ? Math.min(100, (user.secondsRemaining / progressMax) * 100)
    : 0;
  const isLow = user ? user.secondsRemaining > 0 && user.secondsRemaining < 300 : false;
  const isEmpty = user ? user.secondsRemaining <= 0 || !user.planActive : false;

  return (
    <div className="min-h-screen bg-ink text-stone-100">
      {paywallReason && (
        <Paywall reason={paywallReason} onClose={() => setPaywallReason(null)} />
      )}

      {paidToast && (
        <div className="fixed left-1/2 top-4 z-50 -translate-x-1/2 rounded-xl bg-green-600/90 px-5 py-3 text-sm font-medium text-white shadow-lg backdrop-blur">
          Payment received, minutes added!
          <button onClick={() => setPaidToast(false)} className="ml-3 opacity-70 hover:opacity-100">
            Dismiss
          </button>
        </div>
      )}

      {/* Header */}
      <header className="flex items-center justify-between border-b border-white/10 px-4 py-4 sm:px-8">
        <h1 className="font-display text-2xl font-bold tracking-tight text-pink">Yappr</h1>
        <div className="flex items-center gap-4">
          {user && (
            <span className="text-sm text-stone-400">
              {user.firstName ?? user.email}
            </span>
          )}
          <button
            onClick={() => router.push("/settings")}
            className="rounded-full bg-white/10 px-3 py-1 text-sm transition hover:bg-white/20"
          >
            Settings
          </button>
          <button
            onClick={() => signOut()}
            className="rounded-full bg-white/10 px-3 py-1 text-sm transition hover:bg-white/20"
          >
            Sign out
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-8">
        {/* Balance card */}
        <section
          className={`mb-10 rounded-2xl p-6 backdrop-blur ${
            isLow
              ? "bg-lip/10 ring-2 ring-lip/40"
              : isEmpty
                ? "bg-white/5 ring-2 ring-white/10"
                : "bg-white/5"
          }`}
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex-1">
              <div className="mb-1 flex items-center gap-3">
                <p className="text-sm font-medium text-stone-400">Time remaining</p>
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-medium text-stone-400">
                  {getPlanLabel()}
                </span>
              </div>
              <p className={`font-display text-4xl font-bold ${isLow ? "text-lip" : "text-butter"}`}>
                {user ? formatTime(user.secondsRemaining) : "\u2014"}
              </p>

              {user && (
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full rounded-full transition-all ${isLow ? "bg-lip" : "bg-butter"}`}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              )}

              {user?.planExpiresAt && user.planActive && (
                <p className="mt-2 text-sm text-stone-500">
                  Expires {formatDate(user.planExpiresAt)}
                </p>
              )}
              {user && !user.planActive && (
                <p className="mt-2 text-sm text-lip">Plan expired</p>
              )}
            </div>

            <div className="flex flex-col gap-2">
              {isEmpty ? (
                <button
                  onClick={() => setPaywallReason(getPaywallReason())}
                  className="cta rounded-full bg-lip px-6 py-2.5 font-semibold text-white"
                >
                  Get Week Pass
                </button>
              ) : isLow ? (
                <button
                  onClick={() => setPaywallReason("low_balance")}
                  className="cta rounded-full bg-lip px-6 py-2.5 font-semibold text-white"
                >
                  Top up
                </button>
              ) : (
                <button
                  onClick={() => router.push("/pricing")}
                  className="cta rounded-full bg-white/10 px-6 py-2.5 font-semibold text-stone-200 transition hover:bg-white/20"
                >
                  Buy minutes
                </button>
              )}

              {process.env.NODE_ENV !== "production" && (
                <button
                  onClick={() => resetMutation.mutate()}
                  disabled={resetMutation.isPending}
                  className="rounded-full border border-dashed border-stone-700 px-4 py-1 text-xs text-stone-600 transition hover:border-stone-500 hover:text-stone-400 disabled:opacity-50"
                >
                  {resetMutation.isPending ? "Resetting..." : "DEV: Set to 10s"}
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Two feature cards (S5) */}
        <section className="mb-10 grid gap-4 sm:grid-cols-2">
          {/* Speaking Coach card */}
          <button
            onClick={() => router.push("/coach")}
            className="group rounded-2xl bg-white/5 p-6 text-left transition hover:bg-white/10"
          >
            <div className="mb-3 text-3xl">&#127891;</div>
            <h2 className="mb-1 font-display text-xl font-bold text-butter">
              Speaking Coach
            </h2>
            <p className="mb-3 text-sm text-stone-400">
              Learn a new language step by step or practice everyday conversations.
            </p>
            {user?.targetLanguage && (
              <span className="rounded-full bg-butter/10 px-3 py-1 text-xs font-medium text-butter">
                Learning {getLanguageName(user.targetLanguage)}
                {" "}&middot;{" "}
                {user.level.charAt(0) + user.level.slice(1).toLowerCase()}
              </span>
            )}
          </button>

          {/* Live Translator card */}
          <button
            onClick={() => router.push("/translate")}
            className="group rounded-2xl bg-white/5 p-6 text-left transition hover:bg-white/10"
          >
            <div className="mb-3 text-3xl">&#127760;</div>
            <h2 className="mb-1 font-display text-xl font-bold text-sky">
              Live Translator
            </h2>
            <p className="mb-3 text-sm text-stone-400">
              Two people, one phone. Speak your language and hear it in theirs, in real time.
            </p>
            <span className="rounded-full bg-sky/10 px-3 py-1 text-xs font-medium text-sky">
              {user ? formatTime(Math.floor(user.secondsRemaining / TRANSLATOR_RATE)) : "--:--"} at {TRANSLATOR_RATE}&times; rate
            </span>
          </button>
        </section>

        {/* Recent conversations */}
        {conversations.length > 0 && (
          <section>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-pink">
                Recent conversations
              </h2>
              <button
                onClick={() => router.push("/history")}
                className="text-sm text-stone-400 transition hover:text-stone-200"
              >
                View all
              </button>
            </div>
            <div className="space-y-2">
              {conversations.slice(0, 5).map((c) => (
                <button
                  key={c.id}
                  onClick={() => router.push(`/conversation/${c.id}`)}
                  className="flex w-full items-center justify-between rounded-xl bg-white/5 px-5 py-4 text-left transition hover:bg-white/10"
                >
                  <div>
                    <p className="font-medium capitalize text-stone-200">
                      {c.scenario.replace(/-/g, " ")}
                    </p>
                    <p className="text-sm text-stone-500">
                      <span className="rounded bg-white/10 px-1.5 py-0.5 text-xs">
                        {c.mode === "LEARN" ? "Learn" : "Practice"}
                      </span>
                      {" "}&middot;{" "}
                      {formatDate(c.startedAt)} &middot;{" "}
                      {formatTime(c.durationSeconds)}
                    </p>
                  </div>
                  {c.overallScore !== null && (
                    <span className="font-display text-2xl font-bold text-butter">
                      {c.overallScore}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
