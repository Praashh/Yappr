"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useUser } from "@clerk/nextjs";
import { api } from "~/trpc/react";
import { MobileNav } from "~/components/ui/MobileNav";
import { getStepBySlug } from "~/lib/learn-path";
import { getScenarioBySlug } from "~/lib/scenarios";
import { getLanguageName } from "~/lib/languages";

type FilterKind = "all" | "lesson" | "practice" | "translator";

interface HistoryItem {
  id: string;
  kind: "lesson" | "practice" | "translator";
  title: string;
  durationSeconds: number;
  startedAt: Date;
  hasFeedback: boolean;
  href: string;
  actionLabel: string;
  actionIsRetry?: boolean;
}

function TrashIcon() {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 6h18" />
      <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6M14 11v6" />
    </svg>
  );
}

function DayMouth({
  minutes,
  isFuture,
}: {
  minutes: number;
  isFuture: boolean;
}) {
  if (isFuture) {
    return (
      <svg width="72" height="44" viewBox="0 0 120 72" aria-hidden="true">
        <path
          d="M10,36 C34,20 50,20 60,26 C70,20 86,20 110,36 C86,52 70,52 60,52 C50,52 34,52 10,36 Z"
          fill="#FDE6EF"
        />
        <path
          d="M18,36 Q60,38 102,36"
          stroke="#FFB0CE"
          strokeWidth="2"
          fill="none"
        />
      </svg>
    );
  }

  if (minutes <= 0) {
    return (
      <svg width="72" height="44" viewBox="0 0 120 72" aria-hidden="true">
        <path
          d="M10,36 C34,22 50,22 60,28 C70,22 86,22 110,36 C86,50 70,50 60,50 C50,50 34,50 10,36 Z"
          fill="#C96D88"
        />
        <path
          d="M20,36 Q60,39 100,36"
          stroke="#3B0A1E"
          strokeWidth="2.5"
          strokeLinecap="round"
          fill="none"
        />
      </svg>
    );
  }

  // Scale mouth opening height based on minutes talked (1–20+ min)
  const ratio = Math.min(1, minutes / 16);
  const openHalf = 7 + ratio * 12; // 7 to 19
  const lipOuterBottom = 54 + ratio * 10;

  return (
    <svg width="72" height="44" viewBox="0 0 120 72" aria-hidden="true">
      <path
        d={`M8,36 C32,12 50,12 60,21 C70,12 88,12 112,36 C88,${lipOuterBottom} 70,${lipOuterBottom + 4} 60,${lipOuterBottom + 4} C50,${lipOuterBottom + 4} 32,${lipOuterBottom} 8,36 Z`}
        fill="#D4220E"
      />
      <path
        d={`M26,36 Q60,${36 - openHalf} 94,36 Q60,${36 + openHalf} 26,36 Z`}
        fill="#3B0A1E"
      />
    </svg>
  );
}

function formatDurationText(seconds: number, kind: HistoryItem["kind"], hasFeedback: boolean) {
  const label =
    kind === "lesson"
      ? "Lesson"
      : kind === "practice"
        ? "Practice"
        : "Translator";

  if (seconds <= 0 && !hasFeedback && kind !== "translator") {
    return `${label}, no talking yet`;
  }
  if (seconds <= 0) return `${label}, under 1 minute`;
  if (seconds < 60) return `${label}, 1 minute`;
  const mins = Math.max(1, Math.round(seconds / 60));
  return `${label}, ${mins} ${mins === 1 ? "minute" : "minutes"}`;
}

function getDateGroupLabel(date: Date): string {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfItem = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round(
    (startOfToday.getTime() - startOfItem.getTime()) / (1000 * 60 * 60 * 24),
  );

  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  return date.toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

export default function HistoryPage() {
  const router = useRouter();
  const { user: clerkUser } = useUser();
  const initial = (clerkUser?.firstName || clerkUser?.username || "Y").charAt(0).toUpperCase();
  const [filter, setFilter] = useState<FilterKind>("all");

  const conversationsQuery = api.conversation.list.useQuery();
  const translatorQuery = api.translator.list.useQuery();
  const utils = api.useUtils();

  const deleteConversation = api.conversation.delete.useMutation({
    onSuccess: () => void utils.conversation.list.invalidate(),
  });
  const deleteTranslator = api.translator.delete.useMutation({
    onSuccess: () => void utils.translator.list.invalidate(),
  });

  const allItems = useMemo<HistoryItem[]>(() => {
    const convItems: HistoryItem[] = (conversationsQuery.data ?? []).map((c) => {
      const isLearn = c.mode === "LEARN";
      const title = isLearn
        ? (getStepBySlug(c.scenario)?.title ?? c.scenario.replace(/-/g, " "))
        : (getScenarioBySlug(c.scenario)?.title ?? c.scenario.replace(/-/g, " "));
      const hasFeedback = c.overallScore !== null;
      return {
        id: c.id,
        kind: isLearn ? "lesson" : "practice",
        title,
        durationSeconds: c.durationSeconds,
        startedAt: new Date(c.startedAt),
        hasFeedback,
        href: hasFeedback
          ? `/conversation/${c.id}`
          : `/coach?tab=${isLearn ? "learn" : "practice"}`,
        actionLabel: hasFeedback ? "See feedback" : "Try again",
        actionIsRetry: !hasFeedback,
      };
    });

    const trItems: HistoryItem[] = (translatorQuery.data ?? []).map((t) => ({
      id: t.id,
      kind: "translator",
      title: `${getLanguageName(t.myLanguage)} and ${getLanguageName(t.theirLanguage)}`,
      durationSeconds: t.durationSeconds,
      startedAt: new Date(t.startedAt),
      hasFeedback: false,
      href: "/translate",
      actionLabel: "Translate again",
    }));

    return [...convItems, ...trItems].sort(
      (a, b) => b.startedAt.getTime() - a.startedAt.getTime(),
    );
  }, [conversationsQuery.data, translatorQuery.data]);

  // Weekly activity (Mon–Sun of current week)
  const { weekDays, totalWeekMinutes } = useMemo(() => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const dayOfWeek = (todayStart.getDay() + 6) % 7; // Mon=0 .. Sun=6
    const monday = new Date(todayStart);
    monday.setDate(todayStart.getDate() - dayOfWeek);

    const dayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const secondsPerDay = new Array<number>(7).fill(0);

    for (const item of allItems) {
      const itemStart = new Date(
        item.startedAt.getFullYear(),
        item.startedAt.getMonth(),
        item.startedAt.getDate(),
      );
      const idx = Math.round(
        (itemStart.getTime() - monday.getTime()) / (1000 * 60 * 60 * 24),
      );
      if (idx >= 0 && idx < 7) {
        secondsPerDay[idx] = (secondsPerDay[idx] ?? 0) + item.durationSeconds;
      }
    }

    const days = dayNames.map((label, idx) => {
      const secs = secondsPerDay[idx] ?? 0;
      const mins = secs > 0 ? Math.max(1, Math.round(secs / 60)) : 0;
      return {
        label,
        minutes: mins,
        isFuture: idx > dayOfWeek,
      };
    });

    const total = days.reduce((sum, d) => sum + (d.isFuture ? 0 : d.minutes), 0);
    return { weekDays: days, totalWeekMinutes: total };
  }, [allItems]);

  const filteredItems = useMemo(() => {
    if (filter === "all") return allItems;
    return allItems.filter((item) => item.kind === filter);
  }, [allItems, filter]);

  const groupedItems = useMemo(() => {
    const groups: { label: string; items: HistoryItem[] }[] = [];
    for (const item of filteredItems) {
      const label = getDateGroupLabel(item.startedAt);
      const last = groups[groups.length - 1];
      if (last && last.label === label) {
        last.items.push(item);
      } else {
        groups.push({ label, items: [item] });
      }
    }
    return groups;
  }, [filteredItems]);

  const isLoading = conversationsQuery.isLoading || translatorQuery.isLoading;

  return (
    <div className="yappr-focus-light min-h-screen bg-[#FFEDF3] text-[#3B0A1E]">
      {/* Top bar */}
      <header className="mx-auto flex min-h-[72px] w-full max-w-[1040px] items-center justify-between px-5 md:px-6 md:py-6">
        <Link
          href="/dashboard"
          className="plain hidden items-center gap-1.5 text-sm font-semibold text-[#3B0A1E] no-underline md:inline-flex"
        >
          &lt; Dashboard
        </Link>
        <Link
          href="/dashboard"
          className="font-display text-[26px] font-black leading-[44px] tracking-tight text-[#3B0A1E] no-underline md:text-xl"
          style={{ fontStretch: "120%" }}
        >
          Yappr
        </Link>
        <Link
          href="/settings"
          aria-label="Settings and account"
          className="grid h-12 w-12 place-items-center rounded-full bg-[#3B0A1E] font-bold text-white no-underline md:hidden"
        >
          {initial}
        </Link>
      </header>

      <main className="mx-auto flex w-full max-w-[1040px] flex-col gap-8 px-5 pb-[110px] pt-3 md:px-6 md:pb-20 md:pt-2">
        {/* Hero headline */}
        <h1
          className="font-display m-0 font-black leading-[0.98] tracking-[-0.02em] text-[#3B0A1E]"
          style={{
            fontStretch: "100%",
            fontSize: "clamp(34px, 4.5vw, 54px)",
            textWrap: "balance",
          }}
        >
          You&rsquo;ve talked for {totalWeekMinutes}
          <br />
          {totalWeekMinutes === 1 ? "minute" : "minutes"} this week
        </h1>

        {/* Weekly activity strip */}
        <section
          aria-label="Weekly speaking activity"
          className="grid grid-cols-7 gap-2 rounded-[28px] bg-[#FFB0CE]/80 px-4 py-6 sm:px-8 sm:py-7"
        >
          {weekDays.map((day) => (
            <div key={day.label} className="flex flex-col items-center gap-1.5">
              <div className="flex h-12 items-center justify-center">
                <DayMouth minutes={day.minutes} isFuture={day.isFuture} />
              </div>
              <span className="font-display text-lg font-black text-[#3B0A1E]">
                {day.isFuture ? "–" : day.minutes}
              </span>
              <span className="text-xs font-semibold text-[#3B0A1E]/75">
                {day.label}
              </span>
            </div>
          ))}
        </section>

        {/* Filter pills */}
        <div
          role="group"
          aria-label="Filter history"
          className="hscroll -mx-5 flex items-center gap-2 overflow-x-auto px-5 md:mx-0 md:flex-wrap md:gap-2.5 md:overflow-visible md:px-0"
        >
          {(
            [
              { id: "all", label: "Everything" },
              { id: "lesson", label: "Lessons" },
              { id: "practice", label: "Practice" },
              { id: "translator", label: "Translator" },
            ] as const
          ).map((pill) => {
            const active = filter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(pill.id)}
                className={`min-h-[48px] flex-none rounded-full border-0 px-5 text-sm font-bold transition md:min-h-0 md:py-2 ${
                  active
                    ? "bg-[#3B0A1E] text-white"
                    : "bg-[#F9D5E3] text-[#3B0A1E] hover:bg-[#F4C2D6]"
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>

        {/* Loading / Empty */}
        {isLoading && (
          <p className="text-sm font-medium text-[#3B0A1E]/60">Loading...</p>
        )}

        {!isLoading && filteredItems.length === 0 && (
          <div className="rounded-[24px] bg-white p-10 text-center shadow-sm">
            <p className="font-display m-0 text-xl font-black text-[#3B0A1E]">
              Nothing here yet
            </p>
            <p className="m-0 mt-2 text-sm text-[#3B0A1E]/75">
              Start a lesson, practice situation, or translation to see your
              activity here.
            </p>
            <button
              type="button"
              onClick={() => router.push("/coach")}
              className="cta mt-5 rounded-full bg-[#3B0A1E] px-6 py-2.5 text-sm font-bold text-white"
            >
              Go to Speaking coach
            </button>
          </div>
        )}

        {/* Grouped list */}
        <div className="flex flex-col gap-8">
          {groupedItems.map((group) => (
            <section key={group.label} className="flex flex-col gap-3">
              <h2 className="m-0 text-sm font-bold text-[#3B0A1E]">
                {group.label}
              </h2>

              <div className="flex flex-col gap-3">
                {group.items.map((item) => (
                  <div
                    key={`${item.kind}-${item.id}`}
                    className="flex items-center gap-3"
                  >
                    <Link
                      href={item.href}
                      className="flex flex-1 items-center justify-between gap-4 rounded-[18px] bg-white px-6 py-4 text-left no-underline shadow-sm transition hover:shadow-md"
                    >
                      <div className="min-w-0">
                        <p className="m-0 truncate text-[16px] font-bold text-[#3B0A1E]">
                          {item.title}
                        </p>
                        <p className="m-0 mt-0.5 text-xs font-medium text-[#3B0A1E]/65">
                          {formatDurationText(
                            item.durationSeconds,
                            item.kind,
                            item.hasFeedback,
                          )}
                        </p>
                      </div>

                      <span
                        className={`flex-none text-sm font-bold ${
                          item.actionIsRetry
                            ? "text-[#D4220E]"
                            : "text-[#3B0A1E]"
                        }`}
                      >
                        <span className="sr-only md:not-sr-only">
                          {item.actionLabel}{" "}
                        </span>
                        &gt;
                      </span>
                    </Link>

                    <button
                      type="button"
                      aria-label={`Delete ${item.title}`}
                      disabled={
                        deleteConversation.isPending || deleteTranslator.isPending
                      }
                      onClick={() => {
                        if (item.kind === "translator") {
                          deleteTranslator.mutate({ id: item.id });
                        } else {
                          deleteConversation.mutate({ id: item.id });
                        }
                      }}
                      className="flex h-9 w-9 flex-none items-center justify-center rounded-full border-0 bg-transparent text-[#3B0A1E]/45 transition hover:bg-[#3B0A1E]/10 hover:text-[#D4220E] disabled:opacity-40"
                    >
                      <TrashIcon />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      </main>
      <MobileNav active="history" />
    </div>
  );
}
