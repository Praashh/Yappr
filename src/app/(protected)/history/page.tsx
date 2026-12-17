"use client";

import { useRouter } from "next/navigation";
import { api } from "~/trpc/react";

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
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
}

export default function HistoryPage() {
  const router = useRouter();
  const conversationsQuery = api.conversation.list.useQuery();
  const conversations = conversationsQuery.data ?? [];

  return (
    <div className="min-h-screen bg-ink text-stone-100">
      <header className="flex items-center justify-between border-b border-white/10 px-4 py-4 sm:px-8">
        <button
          onClick={() => router.push("/dashboard")}
          className="text-sm text-stone-400 transition hover:text-stone-200"
        >
          &larr; Dashboard
        </button>
        <span className="font-display text-lg font-bold text-pink">Yappr</span>
        <div className="w-16" />
      </header>

      <main className="mx-auto max-w-2xl px-4 py-8 sm:px-8">
        <h1 className="mb-6 font-display text-2xl font-bold text-pink">
          Conversation history
        </h1>

        {conversationsQuery.isLoading && (
          <p className="text-stone-500">Loading...</p>
        )}

        {!conversationsQuery.isLoading && conversations.length === 0 && (
          <div className="rounded-2xl bg-white/5 p-8 text-center">
            <p className="text-stone-400">No conversations yet.</p>
            <button
              onClick={() => router.push("/coach")}
              className="cta mt-4 rounded-full bg-lip px-6 py-2 text-sm font-semibold text-white"
            >
              Start your first conversation
            </button>
          </div>
        )}

        <div className="space-y-2">
          {conversations.map((c) => (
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
                  {formatDate(c.startedAt)} &middot; {formatTime(c.durationSeconds)}
                  {c.language !== "en" && ` \u00B7 ${c.language.toUpperCase()}`}
                </p>
              </div>
              <div className="flex items-center gap-3">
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
                {c.status === "ENDED" && c.overallScore === null && (
                  <span className="text-xs text-stone-600">No feedback</span>
                )}
              </div>
            </button>
          ))}
        </div>
      </main>
    </div>
  );
}
