"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { api } from "~/trpc/react";
import { Paywall } from "~/components/Paywall";
import type { PaywallReason } from "~/components/Paywall";
import { TRANSLATOR_RATE } from "~/lib/plans";
import { getLanguageName } from "~/lib/languages";
import { LEARN_PATH, getStepBySlug } from "~/lib/learn-path";
import { sayDuration, useLanguageFonts } from "~/lib/language-ui";
import { MobileNav } from "~/components/ui/MobileNav";

function buildDashboardLips(open: number) {
  const i = 5 + open * 60;
  const t = 130 - i;
  const b = i + 44;
  const c = (h: number) => (h * 4) / 3;
  return {
    inner: `M46,130C130,${130 - c(i)} 270,${130 - c(i)} 354,130C270,${130 + c(i)} 130,${130 + c(i)} 46,130Z`,
    outer: `M8,130C66,${t + 18} 118,${t - 46} 168,${t - 46}C184,${t - 46} 193,${t - 36} 200,${t - 30}C207,${t - 36} 216,${t - 46} 232,${t - 46}C282,${t - 46} 334,${t + 18} 392,130C310,${130 + c(b)} 90,${130 + c(b)} 8,130Z`,
  };
}

function formatDateHeading(date: Date | string): string {
  const d = new Date(date);
  const now = new Date();
  const fmtDay = (dt: Date) =>
    dt.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const todayKey = fmtDay(now);
  const yesterday = new Date(now.getTime() - 86400000);
  const yesterdayKey = fmtDay(yesterday);
  const dKey = fmtDay(d);
  if (dKey === todayKey) return "today";
  if (dKey === yesterdayKey) return "yesterday";
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    timeZone: "Asia/Kolkata",
  });
}

function formatExpiryDate(date: Date | string): string {
  return new Date(date).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    timeZone: "Asia/Kolkata",
  });
}

function daysUntil(date: Date | string): number {
  const diff = new Date(date).getTime() - Date.now();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

function formatScenarioTitle(slug: string): string {
  const step = getStepBySlug(slug);
  if (step) return step.title;
  const words = slug.replace(/-/g, " ").trim();
  if (!words) return "Conversation";
  return words.charAt(0).toUpperCase() + words.slice(1).toLowerCase();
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
  const progressQuery = api.learn.progress.useQuery();

  const [menu, setMenu] = useState(false);
  const [showAllRecent, setShowAllRecent] = useState(false);
  const [paywallReason, setPaywallReason] = useState<PaywallReason | null>(null);
  const [paidToast, setPaidToast] = useState(false);

  // Load Baloo 2 for the Hindi sample bubble on the Live translator card
  useLanguageFonts(["hi"]);

  const user = userQuery.data;
  const conversations = conversationsQuery.data ?? [];
  const progress = progressQuery.data ?? [];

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

  function getPaywallReason(): PaywallReason {
    if (!user) return "trial_ended";
    if (!user.planActive && user.planExpiresAt) return "plan_expired";
    if (user.secondsRemaining <= 0) return "out_of_minutes";
    return "low_balance";
  }

  const seconds = user?.secondsRemaining ?? 0;
  const out = user ? seconds <= 0 || !user.planActive : false;
  const low = user ? seconds < 120 : false;
  const fresh = user ? !user.targetLanguage : false;

  // Count completed lessons in order
  const completedSlugs = new Set(
    progress.filter((p) => p.completedAt).map((p) => p.stepSlug),
  );
  const firstUnfinishedIdx = LEARN_PATH.findIndex(
    (step) => !completedSlugs.has(step.slug),
  );
  const nextIdx =
    firstUnfinishedIdx === -1 ? LEARN_PATH.length - 1 : firstUnfinishedIdx;
  const doneCount = completedSlugs.size;
  const nextLesson = LEARN_PATH[nextIdx]!;

  const displayName = user?.firstName ?? user?.email?.split("@")[0] ?? "there";
  const initial = displayName.charAt(0).toUpperCase() || "Y";

  const lips = buildDashboardLips(Math.min(1, seconds / 1800));
  const timeBg = low ? "#D4220E" : "#FFCFE0";
  const timeFg = low ? "#fff" : "#3B0A1E";
  const lipFill = low ? "#FFB0CE" : "#D4220E";
  const topBg = low ? "#fff" : "transparent";
  const topLine = low ? "#fff" : "#3B0A1E";

  let timeNote = "You’re ready to go.";
  if (out) {
    timeNote =
      "Top up to start talking again. Your lessons and reviews are still here.";
  } else if (low) {
    const expiryPart = user?.planExpiresAt
      ? ` Your plan ends on ${formatExpiryDate(user.planExpiresAt)}.`
      : "";
    timeNote = `Top up first, or your next conversation will cut out.${expiryPart}`;
  } else if (user?.planExpiresAt) {
    const days = daysUntil(user.planExpiresAt);
    const planName =
      user.secondsRemaining <= 300 && days <= 7 ? "free trial" : "Week Pass";
    timeNote = `Your ${planName} ends on ${formatExpiryDate(user.planExpiresAt)}, in ${days} day${days === 1 ? "" : "s"}.`;
  }

  const levelLabel = user?.level
    ? user.level.charAt(0) + user.level.slice(1).toLowerCase()
    : "beginner";
  const coachMeta = fresh
    ? "Speaking coach"
    : `Speaking coach: ${getLanguageName(user?.targetLanguage ?? "")}, ${levelLabel}`;

  const visibleRecent = showAllRecent ? conversations : conversations.slice(0, 3);
  const toothCount = Math.min(8, LEARN_PATH.length);

  return (
    <div
      className="yappr-focus-light min-h-screen bg-[#FFEDF3] px-5 pb-[120px] text-[#3B0A1E] md:px-6 md:pb-20"
      style={{ fontSize: 18 }}
    >
      <style>{`
        .db-acct:hover { background: #FFBDD5 !important; }
        .db-item:hover { background: #FFEDF3 !important; }
        .db-row { transition: background-color 0.2s; }
        .db-row:hover { background: #FFCFE0 !important; }
        .db-lip { transition: d 0.6s cubic-bezier(.2,.9,.3,1.3); }
        @media (prefers-reduced-motion: reduce) {
          .cta, .db-row, .db-lip { transition: none !important; }
        }
      `}</style>

      {paywallReason && (
        <Paywall reason={paywallReason} onClose={() => setPaywallReason(null)} />
      )}

      {paidToast && (
        <div className="fixed left-1/2 top-4 z-50 -translate-x-1/2 rounded-full bg-[#3B0A1E] px-5 py-3 text-sm font-semibold text-white shadow-lg">
          Payment received, minutes added!
          <button
            type="button"
            onClick={() => setPaidToast(false)}
            className="ml-3 text-[#FFD64A] hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      <header className="mx-auto flex min-h-[72px] max-w-[1200px] items-center justify-between gap-4 md:min-h-[88px] md:gap-6">
        <Link
          href="/dashboard"
          aria-label="Yappr dashboard"
          className="plain font-display text-[26px] font-black leading-[44px] text-[#3B0A1E] no-underline md:text-[28px]"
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

        <div
          className="relative z-10 hidden md:block"
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
              setMenu(false);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") setMenu(false);
          }}
        >
          <button
            type="button"
            className="db-acct flex min-h-[48px] items-center gap-2.5 rounded-full border-0 bg-[#FFCFE0] pl-1.5 pr-3.5 font-bold text-[#3B0A1E]"
            aria-expanded={menu}
            aria-controls="account-menu"
            onClick={() => setMenu((prev) => !prev)}
          >
            <span
              aria-hidden="true"
              className="grid h-9 w-9 place-items-center rounded-full bg-[#3B0A1E] text-white"
            >
              {initial}
            </span>
            <span>{displayName}</span>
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
              <path d="M6 9.5l6 6 6-6" />
            </svg>
          </button>

          {menu && (
            <div
              id="account-menu"
              className="absolute right-0 top-[56px] flex w-[200px] flex-col rounded-[20px] border-2 border-[#3B0A1E] bg-white p-2 shadow-lg"
            >
              <button
                type="button"
                className="db-item flex min-h-[48px] items-center rounded-[12px] border-0 bg-transparent px-[18px] text-left font-semibold text-[#3B0A1E]"
                onClick={() => {
                  setMenu(false);
                  router.push("/history");
                }}
              >
                History
              </button>
              <button
                type="button"
                className="db-item flex min-h-[48px] items-center rounded-[12px] border-0 bg-transparent px-[18px] text-left font-semibold text-[#3B0A1E]"
                onClick={() => {
                  setMenu(false);
                  router.push("/settings");
                }}
              >
                Settings
              </button>
              <button
                type="button"
                className="db-item flex min-h-[48px] items-center rounded-[12px] border-0 bg-transparent px-[18px] text-left font-semibold text-[#3B0A1E]"
                onClick={() => {
                  setMenu(false);
                  void signOut({ redirectUrl: "/" });
                }}
              >
                Sign out
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto flex max-w-[1200px] flex-col gap-7 pt-3">
        <h1
          className="font-display m-0 font-black leading-none tracking-[-0.015em]"
          style={{
            fontStretch: "100%",
            fontSize: "clamp(34px, 4.4vw, 56px)",
            textWrap: "balance",
          }}
        >
          {fresh
            ? `Hi ${displayName}. Let’s get you talking.`
            : `Hi ${displayName}. Ready to talk?`}
        </h1>

        {/* Talking time strip */}
        <section
          aria-label="Talking time"
          className="grid grid-cols-[52px_1fr_auto] items-center gap-x-3 gap-y-2.5 rounded-[28px] py-3.5 pl-[18px] pr-3.5 md:flex md:flex-wrap md:items-center md:gap-y-3.5 md:py-4 md:pl-5 md:pr-[18px]"
          style={{
            background: timeBg,
            color: timeFg,
          }}
        >
          <svg
            viewBox="0 0 400 260"
            aria-hidden="true"
            className="block h-auto w-[52px] flex-none overflow-visible md:w-[clamp(60px,7vw,84px)]"
          >
            <path className="db-lip" d={lips.outer} fill={lipFill} />
            <path className="db-lip" d={lips.inner} fill="#3B0A1E" />
          </svg>

          <div className="contents md:flex md:min-w-0 md:flex-[1_1_200px] md:flex-col md:gap-[3px]">
            <p role="status" className="m-0 text-[20px] font-bold leading-[1.2] md:text-[22px] md:leading-[1.25]">
              {!user
                ? "Checking your talking time..."
                : out
                  ? "You’re out of talking time"
                  : `${sayDuration(seconds)} left to talk`}
            </p>
            <p className="col-span-3 row-start-2 m-0 text-[17px] leading-[1.4] md:text-[18px] md:leading-[1.45]">
              {timeNote}
            </p>
          </div>

          <button
            type="button"
            className="cta min-h-[48px] flex-none rounded-full px-5 text-[17px] font-bold md:min-h-[52px] md:px-7 md:text-[18px]"
            onClick={() => setPaywallReason(getPaywallReason())}
            style={{
              border: `2px solid ${topLine}`,
              background: topBg,
              color: "#3B0A1E",
            }}
          >
            Top up
          </button>
        </section>

        {/* Two main feature cards */}
        <div className="flex flex-wrap items-stretch gap-6">
          {/* Speaking Coach Card */}
          <section
            aria-label="Speaking coach"
            className="relative flex min-w-0 flex-[1.65_1_460px] flex-col overflow-hidden rounded-[44px_44px_44px_6px] bg-[#3B0A1E] text-white"
          >
            <div className="relative h-[118px] flex-none">
              <div
                role="img"
                aria-label={`${doneCount} of ${LEARN_PATH.length} lessons done`}
                className="absolute inset-0 flex px-2.5"
              >
                {Array.from({ length: toothCount }, (_, i) => {
                  const x = (i + 0.5) / toothCount;
                  const edge = 62 - 4 * x * (1 - x) * 24;
                  const isDone = i < doneCount;
                  const isNow = i === nextIdx && !fresh;
                  const bg = isDone ? "#FFD64A" : isNow ? "#fff" : "#CFA9B8";
                  const ink = isNow ? "#D4220E" : "#3B0A1E";
                  return (
                    <span
                      key={i}
                      className="min-w-0 flex-1 px-0.5"
                      style={{ paddingTop: `${Math.round(edge - 14)}px` }}
                    >
                      <span
                        className="font-display flex items-end justify-center pb-2 font-black leading-none"
                        style={{
                          height: isNow ? 66 : 52,
                          borderRadius:
                            "0 0 clamp(12px, 1.8vw, 22px) clamp(12px, 1.8vw, 22px)",
                          background: bg,
                          color: ink,
                          fontSize: "clamp(16px, 1.7vw, 21px)",
                        }}
                      >
                        {i + 1}
                      </span>
                    </span>
                  );
                })}
              </div>
              <svg
                viewBox="0 0 600 70"
                preserveAspectRatio="none"
                aria-hidden="true"
                className="pointer-events-none absolute left-0 top-0 block h-[70px] w-full"
              >
                <path d="M0,0H600V62Q300,14 0,62Z" fill="#D4220E" />
              </svg>
            </div>

            <div
              className="flex flex-1 flex-col items-start gap-3.5 pb-9 pt-[18px]"
              style={{
                paddingLeft: "clamp(24px, 3vw, 40px)",
                paddingRight: "clamp(24px, 3vw, 40px)",
              }}
            >
              <p className="m-0 text-[18px] font-semibold text-[#FFB0CE]">
                {coachMeta}
              </p>
              <h2
                className="font-display m-0 font-black leading-none tracking-[-0.01em]"
                style={{
                  fontStretch: "100%",
                  fontSize: "clamp(32px, 3.8vw, 50px)",
                  textWrap: "balance",
                }}
              >
                {fresh ? "Learn a language by speaking it" : nextLesson.title}
              </h2>
              <p className="m-0 max-w-[28em] text-[19px] leading-[1.5]">
                {fresh
                  ? "Go step by step with short lessons, or jump into an everyday conversation."
                  : nextLesson.goal}
              </p>
              <div className="mt-auto flex w-full flex-col gap-2.5 pt-2.5 md:w-auto md:flex-row md:flex-wrap md:gap-3 md:pt-3.5">
                <Link
                  href={fresh ? "/onboarding" : "/coach"}
                  className="cta cta-light inline-flex min-h-[60px] w-full items-center justify-center gap-3 rounded-full bg-[#FFD64A] px-[30px] text-[20px] font-bold text-[#3B0A1E] no-underline md:w-auto"
                >
                  {!fresh && !out && (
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
                  )}
                  {fresh
                    ? "Choose a language"
                    : out
                      ? `Look at lesson ${nextIdx + 1}`
                      : `Start lesson ${nextIdx + 1}`}
                </Link>

                {!fresh && !out && (
                  <Link
                    href="/coach?tab=practice"
                    className="cta inline-flex min-h-[60px] w-full items-center justify-center rounded-full border-2 border-[#FFB0CE] px-7 text-[18px] font-bold text-white no-underline hover:text-[#FFD64A] md:w-auto"
                  >
                    Practise a conversation
                  </Link>
                )}
              </div>
            </div>
          </section>

          {/* Live Translator Card */}
          <section
            aria-label="Live translator"
            className="flex min-w-0 flex-[1_1_340px] flex-col items-start gap-3.5 rounded-[44px_44px_6px_44px] bg-[#A5DAF2] pb-9 pt-8 text-[#3B0A1E]"
            style={{
              paddingLeft: "clamp(24px, 2.6vw, 34px)",
              paddingRight: "clamp(24px, 2.6vw, 34px)",
            }}
          >
            <div aria-hidden="true" className="mb-2 flex w-full flex-col gap-2">
              <span className="self-start rounded-[22px_22px_22px_4px] bg-white px-[18px] py-[11px] font-semibold leading-[1.3]">
                Where is the station?
              </span>
              <span
                lang="hi"
                className="self-end rounded-[22px_22px_4px_22px] bg-[#3B0A1E] px-5 py-2 text-[23px] font-bold leading-[1.4] text-white"
                style={{
                  fontFamily:
                    "'Baloo 2', 'Kohinoor Devanagari', 'Nirmala UI', sans-serif",
                }}
              >
                स्टेशन कहाँ है?
              </span>
            </div>

            <h2
              className="font-display m-0 font-black leading-[1.05]"
              style={{
                fontStretch: "100%",
                fontSize: "clamp(28px, 2.8vw, 36px)",
              }}
            >
              Live translator
            </h2>
            <p className="m-0 text-[19px] leading-[1.5]">
              Two people, one phone. Speak your language and they hear it in
              theirs, in real time.
            </p>
            <p className="m-0 font-semibold leading-[1.45]">
              {out
                ? "Top up to use the translator."
                : `Uses your time ${TRANSLATOR_RATE} times as fast, so you have ${sayDuration(seconds / TRANSLATOR_RATE)}.`}
            </p>

            <div className="mt-auto w-full pt-2.5 md:w-auto md:pt-3.5">
              {!out ? (
                <Link
                  href="/translate"
                  className="cta inline-flex min-h-[60px] w-full items-center justify-center rounded-full bg-[#3B0A1E] px-[30px] text-[18px] font-bold text-white no-underline hover:text-[#FFD64A] md:w-auto"
                >
                  Start translating
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => setPaywallReason(getPaywallReason())}
                  className="cta min-h-[60px] w-full rounded-full border-0 bg-[#3B0A1E] px-[30px] text-[18px] font-bold text-white md:w-auto"
                >
                  Top up
                </button>
              )}
            </div>
          </section>
        </div>

        {/* Recent conversations */}
        <section className="mt-9 flex flex-col gap-4">
          <div className="flex min-h-[48px] items-center justify-between gap-5">
            <h2
              className="font-display m-0 font-black leading-[1.05]"
              style={{
                fontStretch: "100%",
                fontSize: "clamp(26px, 2.6vw, 34px)",
              }}
            >
              Recent conversations
            </h2>
            {conversations.length > 3 && (
              <button
                type="button"
                className="plain min-h-[48px] flex-none border-0 bg-transparent p-0 font-bold text-[#3B0A1E] underline underline-offset-4"
                aria-expanded={showAllRecent}
                onClick={() => setShowAllRecent((prev) => !prev)}
              >
                {showAllRecent ? "Show fewer" : "View all"}
              </button>
            )}
          </div>

          {conversations.length > 0 ? (
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {visibleRecent.map((c) => {
                const hasTalking = c.durationSeconds > 0;
                const kind = c.mode === "LEARN" ? "Lesson" : "Practice";
                const day = formatDateHeading(c.startedAt);
                const mins = Math.max(1, Math.round(c.durationSeconds / 60));
                const meta = hasTalking
                  ? `${kind} ${day}, ${mins}\u00a0minute${mins === 1 ? "" : "s"}`
                  : `${kind} ${day}, no\u00a0talking\u00a0yet`;
                const href = hasTalking
                  ? `/conversation/${c.id}`
                  : c.mode === "LEARN"
                    ? "/coach"
                    : "/coach?tab=practice";

                return (
                  <li key={c.id}>
                    <Link
                      href={href}
                      className="db-row flex min-h-[84px] items-center justify-between gap-5 rounded-[24px] bg-white py-3.5 pl-6 pr-5 text-[#3B0A1E] no-underline"
                    >
                      <span className="flex min-w-0 flex-col gap-[3px]">
                        <span className="text-[21px] font-bold leading-[1.25]">
                          {formatScenarioTitle(c.scenario)}
                        </span>
                        <span className="leading-[1.4] text-[#74445A]">
                          {meta}
                        </span>
                      </span>
                      <span
                        className="inline-flex flex-none items-center gap-1.5 font-bold"
                        style={{ color: hasTalking ? "#3B0A1E" : "#C01C0A" }}
                      >
                        <span className="sr-only md:not-sr-only">
                          {hasTalking ? "See review" : "Try again"}
                        </span>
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
                          <path d="M9.5 6l6 6-6 6" />
                        </svg>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="m-0 self-start rounded-[32px_32px_32px_6px] bg-[#FFCFE0] px-[30px] py-7 text-[20px] leading-[1.5]">
              Nothing here yet. After your first conversation, you can come back
              to its review from here.
            </p>
          )}
        </section>
      </main>
      <MobileNav active="home" />
    </div>
  );
}
