"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { api } from "~/trpc/react";
import { Paywall } from "~/components/Paywall";
import type { PaywallReason } from "~/components/Paywall";
import type { Category } from "~/lib/scenarios";
import { PLANS } from "~/lib/plans";

const CATEGORY_LABELS: Record<Category, string> = {
  INTERVIEW: "Interview",
  TRAVEL: "Travel",
  DAILY: "Daily Life",
  WORK: "Work",
};

const CATEGORY_COLORS: Record<Category, string> = {
  INTERVIEW: "bg-sky",
  TRAVEL: "bg-butter",
  DAILY: "bg-pink",
  WORK: "bg-blush",
};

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

  const [paywallReason, setPaywallReason] = useState<PaywallReason | null>(
    null,
  );

  // Show toast and refetch after payment redirect
  const [paidToast, setPaidToast] = useState(false);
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

  const scenariosQuery = api.scenario.list.useQuery();
  const conversationsQuery = api.conversation.list.useQuery();
  const startMutation = api.conversation.start.useMutation({
    onSuccess(data) {
      sessionStorage.setItem(
        `livekit_${data.conversationId}`,
        JSON.stringify({
          token: data.token,
          serverUrl: data.serverUrl,
          maxSeconds: data.maxSeconds,
        }),
      );
      router.push(`/talk/${data.conversationId}`);
    },
    onError(err) {
      if (err.message === "OUT_OF_TIME") {
        // Open paywall instead of redirecting to pricing
        const reason = getPaywallReason();
        setPaywallReason(reason);
      }
    },
  });

  // Dev-only: reset seconds to 10 for testing
  const resetMutation = api.user.devResetSeconds.useMutation({
    onSuccess() {
      utils.user.me.invalidate();
    },
  });

  const user = userQuery.data;
  const scenarios = scenariosQuery.data ?? [];
  const conversations = conversationsQuery.data ?? [];

  const getPaywallReason = useCallback((): PaywallReason => {
    if (!user) return "trial_ended";
    if (!user.planActive && user.planExpiresAt) return "plan_expired";
    if (user.secondsRemaining <= 0) return "out_of_minutes";
    return "trial_ended";
  }, [user]);

  function handleScenarioClick(slug: string) {
    if (!user) return;
    // If user has no time, show paywall instead of trying to start
    if (user.secondsRemaining <= 0 || !user.planActive) {
      setPaywallReason(getPaywallReason());
      return;
    }
    startMutation.mutate({ scenario: slug });
  }

  // Plan label for balance card
  function getPlanLabel(): string {
    if (!user) return "";
    if (!user.planActive) return "No active plan";
    if (!user.planExpiresAt) return "Free trial";
    const days = daysUntil(user.planExpiresAt);
    // If user has <= 300 seconds and hasn't purchased, it's free trial
    if (user.secondsRemaining <= 300 && days <= 7) return "Free trial";
    return `Week Pass \u2014 expires in ${days} day${days !== 1 ? "s" : ""}`;
  }

  // Progress bar percentage (of 2400 seconds = Week Pass total)
  const progressMax = PLANS.WEEK_PASS.seconds;
  const progressPct = user
    ? Math.min(100, (user.secondsRemaining / progressMax) * 100)
    : 0;
  const isLow = user ? user.secondsRemaining > 0 && user.secondsRemaining < 300 : false;
  const isEmpty = user ? user.secondsRemaining <= 0 || !user.planActive : false;

  // Grouped scenarios
  const grouped = scenarios.reduce<Record<string, typeof scenarios>>(
    (acc, s) => {
      const cat = s.category;
      if (!acc[cat]) acc[cat] = [];
      acc[cat].push(s);
      return acc;
    },
    {},
  );

  return (
    <div className="min-h-screen bg-ink text-stone-100">
      {/* Paywall modal */}
      {paywallReason && (
        <Paywall
          reason={paywallReason}
          onClose={() => setPaywallReason(null)}
        />
      )}

      {/* Payment success toast */}
      {paidToast && (
        <div className="fixed left-1/2 top-4 z-50 -translate-x-1/2 rounded-xl bg-green-600/90 px-5 py-3 text-sm font-medium text-white shadow-lg backdrop-blur">
          Payment received, minutes added!
          <button
            onClick={() => setPaidToast(false)}
            className="ml-3 opacity-70 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Header */}
      <header className="flex items-center justify-between border-b border-white/10 px-4 py-4 sm:px-8">
        <h1 className="font-display text-2xl font-bold tracking-tight text-pink">
          Yappr
        </h1>
        <div className="flex items-center gap-4">
          {user && (
            <span className="text-sm text-stone-400">
              {user.firstName ?? user.email}
            </span>
          )}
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
                <p className="text-sm font-medium text-stone-400">
                  Time remaining
                </p>
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-medium text-stone-400">
                  {getPlanLabel()}
                </span>
              </div>
              <p
                className={`font-display text-4xl font-bold ${
                  isLow ? "text-lip" : "text-butter"
                }`}
              >
                {user ? formatTime(user.secondsRemaining) : "\u2014"}
              </p>

              {/* Progress bar */}
              {user && (
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full rounded-full transition-all ${
                      isLow ? "bg-lip" : "bg-butter"
                    }`}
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
                  onClick={() =>
                    setPaywallReason(getPaywallReason())
                  }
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

              {/* Dev-only reset button */}
              {process.env.NODE_ENV !== "production" && (
                <button
                  onClick={() => resetMutation.mutate()}
                  disabled={resetMutation.isPending}
                  className="rounded-full border border-dashed border-stone-700 px-4 py-1 text-xs text-stone-600 transition hover:border-stone-500 hover:text-stone-400 disabled:opacity-50"
                >
                  {resetMutation.isPending
                    ? "Resetting..."
                    : "DEV: Set to 10s"}
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Scenarios */}
        <section className="mb-10">
          <h2 className="mb-6 font-display text-xl font-bold text-pink">
            Pick a scenario
          </h2>
          {Object.entries(grouped).map(([category, items]) => (
            <div key={category} className="mb-6">
              <h3 className="mb-3 text-sm font-semibold uppercase tracking-widest text-stone-500">
                {CATEGORY_LABELS[category as Category] ?? category}
              </h3>
              <div className="grid gap-3 sm:grid-cols-2">
                {items.map((s) => (
                  <button
                    key={s.slug}
                    disabled={startMutation.isPending}
                    onClick={() => handleScenarioClick(s.slug)}
                    className="group relative overflow-hidden rounded-xl bg-white/5 p-5 text-left transition hover:bg-white/10 disabled:opacity-50"
                  >
                    <span
                      className={`absolute right-3 top-3 rounded-full ${CATEGORY_COLORS[s.category as Category] ?? "bg-white/20"} px-2 py-0.5 text-xs font-semibold text-ink`}
                    >
                      {s.difficulty}
                    </span>
                    <p className="mb-1 font-semibold text-stone-100">
                      {s.title}
                    </p>
                    <p className="text-sm text-stone-400">{s.description}</p>
                    {s.language !== "en" && (
                      <span className="mt-2 inline-block rounded bg-white/10 px-2 py-0.5 text-xs text-stone-300">
                        {s.language.toUpperCase()}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          ))}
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
                  onClick={() =>
                    router.push(
                      c.status === "ENDED"
                        ? `/conversation/${c.id}`
                        : `/talk/${c.id}`,
                    )
                  }
                  className="flex w-full items-center justify-between rounded-xl bg-white/5 px-5 py-4 text-left transition hover:bg-white/10"
                >
                  <div>
                    <p className="font-medium text-stone-200">
                      {c.scenario.replace(/-/g, " ")}
                    </p>
                    <p className="text-sm text-stone-500">
                      {formatDate(c.startedAt)} ·{" "}
                      {formatTime(c.durationSeconds)}
                    </p>
                  </div>
                  {c.overallScore !== null && (
                    <span className="font-display text-2xl font-bold text-butter">
                      {c.overallScore}
                    </span>
                  )}
                  {c.status === "ACTIVE" && (
                    <span className="rounded-full bg-green-500/20 px-2 py-0.5 text-xs font-semibold text-green-400">
                      LIVE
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
