"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { api } from "~/trpc/react";
import type { Category } from "~/lib/scenarios";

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

  // Show toast and refetch after payment redirect
  const [paidToast, setPaidToast] = useState(false);
  useEffect(() => {
    if (searchParams.get("paid") !== "1") return;
    setPaidToast(true);
    // Refetch a few times so the webhook has time to arrive
    const timers = [1000, 3000, 6000].map((ms) =>
      setTimeout(() => utils.user.me.invalidate(), ms),
    );
    // Clear the query param without a full reload
    const url = new URL(window.location.href);
    url.searchParams.delete("paid");
    window.history.replaceState({}, "", url.pathname);
    return () => timers.forEach(clearTimeout);
  }, [searchParams, utils]);
  const scenariosQuery = api.scenario.list.useQuery();
  const conversationsQuery = api.conversation.list.useQuery();
  const startMutation = api.conversation.start.useMutation({
    onSuccess(data) {
      // Store LiveKit connection data for the talk page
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
        router.push("/pricing");
      }
    },
  });

  const user = userQuery.data;
  const scenarios = scenariosQuery.data ?? [];
  const conversations = conversationsQuery.data ?? [];

  // Group scenarios by category
  const grouped = scenarios.reduce<
    Record<string, typeof scenarios>
  >((acc, s) => {
    const cat = s.category;
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(s);
    return acc;
  }, {});

  return (
    <div className="min-h-screen bg-ink text-stone-100">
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
        <section className="mb-10 rounded-2xl bg-white/5 p-6 backdrop-blur">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-stone-400">
                Time remaining
              </p>
              <p className="font-display text-4xl font-bold text-butter">
                {user ? formatTime(user.secondsRemaining) : "—"}
              </p>
              {user?.planExpiresAt && user.planActive && (
                <p className="mt-1 text-sm text-stone-500">
                  Expires {formatDate(user.planExpiresAt)}
                </p>
              )}
              {user && !user.planActive && (
                <p className="mt-1 text-sm text-lip">Plan expired</p>
              )}
            </div>
            <button
              onClick={() => router.push("/pricing")}
              className="cta rounded-full bg-lip px-6 py-2.5 font-semibold text-white"
            >
              Buy minutes
            </button>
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
                    onClick={() => startMutation.mutate({ scenario: s.slug })}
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
                      {formatDate(c.startedAt)} · {formatTime(c.durationSeconds)}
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
