"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useClerk } from "@clerk/nextjs";
import { useEffect, useState } from "react";
import { api } from "~/trpc/react";
import { LANGUAGES, getLanguageName } from "~/lib/languages";
import { MobileNav } from "~/components/ui/MobileNav";

const LEVELS = [
  { value: "BEGINNER" as const, label: "Beginner" },
  { value: "INTERMEDIATE" as const, label: "Intermediate" },
  { value: "ADVANCED" as const, label: "Advanced" },
];

type SpeedOption = "slow" | "normal" | "fast";
type CorrectWhen = "during" | "end";
type ReminderTime = "morning" | "midday" | "evening";

interface LocalPrefs {
  talkingSpeed: SpeedOption;
  showEnglish: boolean;
  showPronunciation: boolean;
  correctMe: CorrectWhen;
  remindToPractise: boolean;
  reminderTime: ReminderTime;
  keepRecordings: boolean;
}

const DEFAULT_PREFS: LocalPrefs = {
  talkingSpeed: "normal",
  showEnglish: true,
  showPronunciation: true,
  correctMe: "during",
  remindToPractise: true,
  reminderTime: "evening",
  keepRecordings: true,
};

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-8 w-14 flex-none items-center rounded-full border-0 p-1 transition-colors ${
        checked ? "bg-[#3B0A1E]" : "bg-[#E6CDD7]"
      }`}
    >
      <span
        className={`inline-block h-6 w-6 rounded-full transition-transform ${
          checked
            ? "translate-x-6 bg-[#FFD64A]"
            : "translate-x-0 bg-white"
        }`}
      />
    </button>
  );
}

function SegmentedPill<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (val: T) => void;
  label: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex rounded-full bg-[#F9D5E3] p-1"
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.value)}
            className={`rounded-full border-0 px-3.5 py-1.5 text-xs font-bold transition ${
              active
                ? "bg-[#3B0A1E] text-white"
                : "bg-transparent text-[#3B0A1E] hover:bg-[#3B0A1E]/5"
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export default function SettingsPage() {
  const router = useRouter();
  const { signOut, openUserProfile } = useClerk();
  const userQuery = api.user.me.useQuery();
  const user = userQuery.data;
  const utils = api.useUtils();

  const [prefs, setPrefs] = useState<LocalPrefs>(DEFAULT_PREFS);
  const [editingLearning, setEditingLearning] = useState<
    "native" | "target" | "level" | null
  >(null);
  const [firstName, setFirstName] = useState("");
  const [nameInitialized, setNameInitialized] = useState(false);
  const [saveNote, setSaveNote] = useState("Changes save by themselves");
  const [confirmDeleteConvos, setConfirmDeleteConvos] = useState(false);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);

  // Load local preferences
  useEffect(() => {
    try {
      const raw = localStorage.getItem("yappr_settings");
      if (raw) {
        setPrefs({ ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<LocalPrefs>) });
      }
    } catch {
      // ignore
    }
  }, []);

  if (user && !nameInitialized) {
    setFirstName(user.firstName ?? "");
    setNameInitialized(true);
  }

  function flashSaved() {
    setSaveNote("Saved");
    setTimeout(() => setSaveNote("Changes save by themselves"), 1800);
  }

  function updatePref<K extends keyof LocalPrefs>(key: K, val: LocalPrefs[K]) {
    setPrefs((prev) => {
      const next = { ...prev, [key]: val };
      try {
        localStorage.setItem("yappr_settings", JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    flashSaved();
  }

  const setLanguageMutation = api.user.setLanguage.useMutation({
    onSuccess: () => {
      void utils.user.me.invalidate();
      setEditingLearning(null);
      flashSaved();
    },
  });

  const updateProfileMutation = api.user.updateProfile.useMutation({
    onSuccess: () => {
      void utils.user.me.invalidate();
      flashSaved();
    },
  });

  const deleteConvosMutation = api.user.deleteAllConversations.useMutation({
    onSuccess: () => {
      void utils.conversation.list.invalidate();
      setConfirmDeleteConvos(false);
      setSaveNote("All conversations deleted");
      setTimeout(() => setSaveNote("Changes save by themselves"), 2500);
    },
  });

  const deleteAccountMutation = api.user.deleteAccount.useMutation({
    onSuccess: async () => {
      await signOut({ redirectUrl: "/" });
    },
  });

  const targetLangName = getLanguageName(user?.targetLanguage ?? "hi");
  const nativeLangName = getLanguageName(user?.nativeLanguage ?? "en");
  const levelLabel =
    LEVELS.find((l) => l.value === user?.level)?.label ?? "Beginner";

  const minutesLeft = user ? Math.ceil(user.secondsRemaining / 60) : 0;
  const trialText = (() => {
    if (!user?.planExpiresAt) return "Top up anytime to keep talking.";
    const exp = new Date(user.planExpiresAt);
    const diffDays = Math.max(
      0,
      Math.ceil((exp.getTime() - Date.now()) / (1000 * 60 * 60 * 24)),
    );
    const formatted = exp.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
    });
    return `Your plan ends on ${formatted}, in ${diffDays} ${diffDays === 1 ? "day" : "days"}.`;
  })();

  return (
    <div className="yappr-focus-light min-h-screen bg-[#FFEDF3] text-[#3B0A1E]">
      {/* Top bar */}
      <header className="mx-auto flex min-h-[68px] w-full max-w-[960px] items-center justify-between px-5 md:px-6 md:py-6">
        <Link
          href="/dashboard"
          className="plain inline-flex items-center gap-1.5 text-sm font-semibold text-[#3B0A1E] no-underline"
        >
          &lt; Home
        </Link>
        <Link
          href="/dashboard"
          className="font-display text-xl font-black tracking-tight text-[#3B0A1E] no-underline"
        >
          Yappr
        </Link>
      </header>

      <main className="mx-auto flex w-full max-w-[960px] flex-col gap-10 px-5 pb-[116px] pt-3 md:px-6 md:pb-20 md:pt-2">
        {/* Heading */}
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <h1
            className="font-display m-0 font-black leading-[0.98] tracking-[-0.02em] text-[#3B0A1E]"
            style={{
              fontStretch: "100%",
              fontSize: "clamp(36px, 4.5vw, 52px)",
            }}
          >
            Settings
          </h1>
          <span className="text-xs font-medium text-[#3B0A1E]/75">
            {saveNote}
          </span>
        </div>

        {/* 1. Learning */}
        <section className="grid grid-cols-1 items-start gap-5 md:grid-cols-[0.65fr_1.35fr]">
          <h2 className="font-display m-0 pt-2 text-2xl font-black text-[#3B0A1E]">
            Learning
          </h2>

          <div className="divide-y divide-[#3B0A1E]/10 rounded-[24px] bg-white px-6 py-2 shadow-sm">
            {/* You speak */}
            <div className="py-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="m-0 text-sm font-bold text-[#3B0A1E]">
                    You speak
                  </p>
                  <p className="m-0 mt-0.5 text-sm text-[#3B0A1E]/75">
                    {nativeLangName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setEditingLearning((v) =>
                      v === "native" ? null : "native",
                    )
                  }
                  className="plain border-0 bg-transparent text-sm font-bold text-[#3B0A1E] underline underline-offset-4"
                >
                  {editingLearning === "native" ? "Close" : "Change"}
                </button>
              </div>
              {editingLearning === "native" && user && (
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {LANGUAGES.filter((l) => l.code !== user.targetLanguage).map(
                    (l) => (
                      <button
                        key={l.code}
                        type="button"
                        disabled={setLanguageMutation.isPending}
                        onClick={() =>
                          setLanguageMutation.mutate({
                            nativeLanguage: l.code,
                            targetLanguage: user.targetLanguage ?? "hi",
                            level: user.level,
                          })
                        }
                        className={`rounded-xl border-0 px-3 py-2 text-left text-xs font-bold transition ${
                          user.nativeLanguage === l.code
                            ? "bg-[#3B0A1E] text-white"
                            : "bg-[#FFEDF3] text-[#3B0A1E] hover:bg-[#FFD64A]"
                        }`}
                      >
                        {l.flag} {l.name}
                      </button>
                    ),
                  )}
                </div>
              )}
            </div>

            {/* You're learning */}
            <div className="py-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="m-0 text-sm font-bold text-[#3B0A1E]">
                    You&rsquo;re learning
                  </p>
                  <p className="m-0 mt-0.5 text-sm text-[#3B0A1E]/75">
                    {targetLangName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setEditingLearning((v) =>
                      v === "target" ? null : "target",
                    )
                  }
                  className="plain border-0 bg-transparent text-sm font-bold text-[#3B0A1E] underline underline-offset-4"
                >
                  {editingLearning === "target" ? "Close" : "Change"}
                </button>
              </div>
              {editingLearning === "target" && user && (
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {LANGUAGES.filter((l) => l.code !== user.nativeLanguage).map(
                    (l) => (
                      <button
                        key={l.code}
                        type="button"
                        disabled={setLanguageMutation.isPending}
                        onClick={() =>
                          setLanguageMutation.mutate({
                            nativeLanguage: user.nativeLanguage ?? "en",
                            targetLanguage: l.code,
                            level: user.level,
                          })
                        }
                        className={`rounded-xl border-0 px-3 py-2 text-left text-xs font-bold transition ${
                          user.targetLanguage === l.code
                            ? "bg-[#3B0A1E] text-white"
                            : "bg-[#FFEDF3] text-[#3B0A1E] hover:bg-[#FFD64A]"
                        }`}
                      >
                        {l.flag} {l.name}
                      </button>
                    ),
                  )}
                </div>
              )}
            </div>

            {/* Your level */}
            <div className="py-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="m-0 text-sm font-bold text-[#3B0A1E]">
                    Your level
                  </p>
                  <p className="m-0 mt-0.5 text-sm text-[#3B0A1E]/75">
                    {levelLabel}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setEditingLearning((v) => (v === "level" ? null : "level"))
                  }
                  className="plain border-0 bg-transparent text-sm font-bold text-[#3B0A1E] underline underline-offset-4"
                >
                  {editingLearning === "level" ? "Close" : "Change"}
                </button>
              </div>
              {editingLearning === "level" && user && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {LEVELS.map((l) => (
                    <button
                      key={l.value}
                      type="button"
                      disabled={setLanguageMutation.isPending}
                      onClick={() =>
                        setLanguageMutation.mutate({
                          nativeLanguage: user.nativeLanguage ?? "en",
                          targetLanguage: user.targetLanguage ?? "hi",
                          level: l.value,
                        })
                      }
                      className={`rounded-full border-0 px-4 py-2 text-xs font-bold transition ${
                        user.level === l.value
                          ? "bg-[#3B0A1E] text-white"
                          : "bg-[#FFEDF3] text-[#3B0A1E] hover:bg-[#FFD64A]"
                      }`}
                    >
                      {l.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 2. Conversations */}
        <section className="grid grid-cols-1 items-start gap-5 md:grid-cols-[0.65fr_1.35fr]">
          <div className="pt-2">
            <h2 className="font-display m-0 text-2xl font-black text-[#3B0A1E]">
              Conversations
            </h2>
            <p className="m-0 mt-1 text-xs font-medium text-[#3B0A1E]/70">
              These apply to your next conversation.
            </p>
          </div>

          <div className="divide-y divide-[#3B0A1E]/10 rounded-[24px] bg-white px-6 py-2 shadow-sm">
            {/* Talking speed */}
            <div className="flex flex-wrap items-center justify-between gap-4 py-4">
              <p className="m-0 text-sm font-bold text-[#3B0A1E]">
                Yappr&rsquo;s talking speed
              </p>
              <div className="flex items-center gap-3">
                <svg
                  width="36"
                  height="22"
                  viewBox="0 0 120 72"
                  aria-hidden="true"
                >
                  <path
                    d="M8,36 C32,12 50,12 60,21 C70,12 88,12 112,36 C88,60 70,64 60,64 C50,64 32,60 8,36 Z"
                    fill="#D4220E"
                  />
                  <path
                    d="M26,36 Q60,24 94,36 Q60,48 26,36 Z"
                    fill="#3B0A1E"
                  />
                </svg>
                <SegmentedPill
                  label="Yappr's talking speed"
                  value={prefs.talkingSpeed}
                  onChange={(v) => updatePref("talkingSpeed", v)}
                  options={[
                    { value: "slow", label: "Slow" },
                    { value: "normal", label: "Normal" },
                    { value: "fast", label: "Fast" },
                  ]}
                />
              </div>
            </div>

            {/* Show English */}
            <div className="flex items-center justify-between gap-4 py-4">
              <div>
                <p className="m-0 text-sm font-bold text-[#3B0A1E]">
                  Show English
                </p>
                <p className="m-0 mt-0.5 text-xs text-[#3B0A1E]/70">
                  Translations under each line of {targetLangName}.
                </p>
              </div>
              <Toggle
                label="Show English"
                checked={prefs.showEnglish}
                onChange={(v) => updatePref("showEnglish", v)}
              />
            </div>

            {/* Show pronunciation */}
            <div className="flex items-center justify-between gap-4 py-4">
              <div>
                <p className="m-0 text-sm font-bold text-[#3B0A1E]">
                  Show pronunciation
                </p>
                <p className="m-0 mt-0.5 text-xs text-[#3B0A1E]/70">
                  {targetLangName} written in English letters, like &ldquo;namaste&rdquo;.
                </p>
              </div>
              <Toggle
                label="Show pronunciation"
                checked={prefs.showPronunciation}
                onChange={(v) => updatePref("showPronunciation", v)}
              />
            </div>

            {/* Correct me */}
            <div className="flex flex-wrap items-center justify-between gap-4 py-4">
              <p className="m-0 text-sm font-bold text-[#3B0A1E]">
                Correct me
              </p>
              <SegmentedPill
                label="Correct me"
                value={prefs.correctMe}
                onChange={(v) => updatePref("correctMe", v)}
                options={[
                  { value: "during", label: "As I talk" },
                  { value: "end", label: "At the end" },
                ]}
              />
            </div>
          </div>
        </section>

        {/* 3. Reminder */}
        <section className="grid grid-cols-1 items-start gap-5 md:grid-cols-[0.65fr_1.35fr]">
          <h2 className="font-display m-0 pt-2 text-2xl font-black text-[#3B0A1E]">
            Reminder
          </h2>

          <div className="divide-y divide-[#3B0A1E]/10 rounded-[24px] bg-white px-6 py-2 shadow-sm">
            <div className="flex items-center justify-between gap-4 py-4">
              <div>
                <p className="m-0 text-sm font-bold text-[#3B0A1E]">
                  Remind me to practise
                </p>
                <p className="m-0 mt-0.5 text-xs text-[#3B0A1E]/70">
                  One message a day, only if you haven&rsquo;t talked yet.
                </p>
              </div>
              <Toggle
                label="Remind me to practise"
                checked={prefs.remindToPractise}
                onChange={(v) => updatePref("remindToPractise", v)}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 py-4">
              <p className="m-0 text-sm font-bold text-[#3B0A1E]">
                Time of day
              </p>
              <SegmentedPill
                label="Time of day"
                value={prefs.reminderTime}
                onChange={(v) => updatePref("reminderTime", v)}
                options={[
                  { value: "morning", label: "Morning" },
                  { value: "midday", label: "Midday" },
                  { value: "evening", label: "Evening" },
                ]}
              />
            </div>
          </div>
        </section>

        {/* 4. Talking time */}
        <section className="grid grid-cols-1 items-start gap-5 md:grid-cols-[0.65fr_1.35fr]">
          <h2 className="font-display m-0 pt-2 text-2xl font-black text-[#3B0A1E]">
            Talking time
          </h2>

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-[24px] bg-white px-6 py-5 shadow-sm">
            <div>
              <p className="m-0 text-sm font-bold text-[#3B0A1E]">
                {minutesLeft} {minutesLeft === 1 ? "minute" : "minutes"} left
              </p>
              <p className="m-0 mt-0.5 text-xs text-[#3B0A1E]/70">
                {trialText}
              </p>
            </div>
            <button
              type="button"
              onClick={() => router.push("/pricing")}
              className="cta rounded-full border-0 bg-[#3B0A1E] px-6 py-2.5 text-xs font-bold text-white"
            >
              Top up
            </button>
          </div>
        </section>

        {/* 5. Your details */}
        <section className="grid grid-cols-1 items-start gap-5 md:grid-cols-[0.65fr_1.35fr]">
          <h2 className="font-display m-0 pt-2 text-2xl font-black text-[#3B0A1E]">
            Your details
          </h2>

          <div className="flex flex-col gap-5 rounded-[24px] bg-white p-6 shadow-sm">
            <div>
              <label
                htmlFor="settings-first-name"
                className="mb-1.5 block text-sm font-bold text-[#3B0A1E]"
              >
                First name
              </label>
              <input
                id="settings-first-name"
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                onBlur={() => {
                  const trimmed = firstName.trim();
                  if (trimmed && trimmed !== (user?.firstName ?? "")) {
                    updateProfileMutation.mutate({ firstName: trimmed });
                  }
                }}
                className="w-full rounded-[12px] border border-[#3B0A1E]/40 bg-white px-4 py-2.5 text-sm font-medium text-[#3B0A1E]"
              />
            </div>

            <div>
              <label
                htmlFor="settings-email"
                className="mb-1.5 block text-sm font-bold text-[#3B0A1E]"
              >
                Email
              </label>
              <input
                id="settings-email"
                type="email"
                readOnly
                value={user?.email ?? ""}
                className="w-full rounded-[12px] border border-[#3B0A1E]/40 bg-white px-4 py-2.5 text-sm font-medium text-[#3B0A1E]/85"
              />
            </div>

            <div className="flex items-center justify-between border-t border-[#3B0A1E]/10 pt-4">
              <span className="text-sm font-bold text-[#3B0A1E]">
                Password
              </span>
              <button
                type="button"
                onClick={() => openUserProfile()}
                className="plain border-0 bg-transparent text-sm font-bold text-[#3B0A1E] underline underline-offset-4"
              >
                Change password
              </button>
            </div>
          </div>
        </section>

        {/* 6. Privacy */}
        <section className="grid grid-cols-1 items-start gap-5 md:grid-cols-[0.65fr_1.35fr]">
          <h2 className="font-display m-0 pt-2 text-2xl font-black text-[#3B0A1E]">
            Privacy
          </h2>

          <div className="divide-y divide-[#3B0A1E]/10 rounded-[24px] bg-white px-6 py-2 shadow-sm">
            <div className="flex items-center justify-between gap-4 py-4">
              <div>
                <p className="m-0 text-sm font-bold text-[#3B0A1E]">
                  Keep my recordings
                </p>
                <p className="m-0 mt-0.5 text-xs text-[#3B0A1E]/70">
                  Saved with your feedback.
                </p>
              </div>
              <Toggle
                label="Keep my recordings"
                checked={prefs.keepRecordings}
                onChange={(v) => updatePref("keepRecordings", v)}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 py-4">
              <div>
                <p className="m-0 text-sm font-bold text-[#3B0A1E]">
                  Delete my conversations
                </p>
                <p className="m-0 mt-0.5 text-xs text-[#3B0A1E]/70">
                  Removes every recording, transcript and score.
                </p>
              </div>
              {confirmDeleteConvos ? (
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={deleteConvosMutation.isPending}
                    onClick={() => deleteConvosMutation.mutate()}
                    className="rounded-full border-0 bg-[#D4220E] px-4 py-1.5 text-xs font-bold text-white"
                  >
                    {deleteConvosMutation.isPending ? "Deleting..." : "Confirm"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteConvos(false)}
                    className="border-0 bg-transparent text-xs font-bold text-[#3B0A1E]"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteConvos(true)}
                  className="plain border-0 bg-transparent text-sm font-bold text-[#D4220E] underline underline-offset-4"
                >
                  Delete all
                </button>
              )}
            </div>
          </div>
        </section>

        {/* 7. Account */}
        <section className="grid grid-cols-1 items-start gap-5 md:grid-cols-[0.65fr_1.35fr]">
          <h2 className="font-display m-0 pt-2 text-2xl font-black text-[#3B0A1E]">
            Account
          </h2>

          <div className="divide-y divide-[#3B0A1E]/10 rounded-[24px] bg-white px-6 py-2 shadow-sm">
            <div className="flex items-center justify-between gap-4 py-4">
              <div>
                <p className="m-0 text-sm font-bold text-[#3B0A1E]">Sign out</p>
                <p className="m-0 mt-0.5 text-xs text-[#3B0A1E]/70">
                  On this device.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void signOut({ redirectUrl: "/" })}
                className="plain border-0 bg-transparent text-sm font-bold text-[#3B0A1E] underline underline-offset-4"
              >
                Sign out
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 py-4">
              <p className="m-0 text-sm font-bold text-[#3B0A1E]">
                Delete my account
              </p>
              {confirmDeleteAccount ? (
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={deleteAccountMutation.isPending}
                    onClick={() => deleteAccountMutation.mutate()}
                    className="rounded-full border-0 bg-[#D4220E] px-4 py-1.5 text-xs font-bold text-white"
                  >
                    {deleteAccountMutation.isPending
                      ? "Deleting..."
                      : "Confirm delete"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteAccount(false)}
                    className="border-0 bg-transparent text-xs font-bold text-[#3B0A1E]"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteAccount(true)}
                  className="plain border-0 bg-transparent text-sm font-bold text-[#D4220E] underline underline-offset-4"
                >
                  Delete account
                </button>
              )}
            </div>
          </div>
        </section>
      </main>
      <MobileNav active="none" />
    </div>
  );
}
