"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "~/trpc/react";
import { LANGUAGES, getLanguageName } from "~/lib/languages";

const LEVELS = [
  { value: "BEGINNER" as const, label: "Beginner" },
  { value: "INTERMEDIATE" as const, label: "Intermediate" },
  { value: "ADVANCED" as const, label: "Advanced" },
];

export default function SettingsPage() {
  const router = useRouter();
  const userQuery = api.user.me.useQuery();
  const user = userQuery.data;
  const utils = api.useUtils();

  const [nativeLang, setNativeLang] = useState("");
  const [targetLang, setTargetLang] = useState("");
  const [level, setLevel] = useState<"BEGINNER" | "INTERMEDIATE" | "ADVANCED">("BEGINNER");
  const [initialized, setInitialized] = useState(false);

  // Initialize from user data
  if (user && !initialized) {
    setNativeLang(user.nativeLanguage ?? "");
    setTargetLang(user.targetLanguage ?? "");
    setLevel(user.level as "BEGINNER" | "INTERMEDIATE" | "ADVANCED");
    setInitialized(true);
  }

  const setLanguageMutation = api.user.setLanguage.useMutation({
    onSuccess() {
      utils.user.me.invalidate();
      router.push("/dashboard");
    },
  });

  function handleSave() {
    setLanguageMutation.mutate({
      nativeLanguage: nativeLang,
      targetLanguage: targetLang,
      level,
    });
  }

  return (
    <div className="min-h-screen bg-ink text-stone-100">
      <header className="flex items-center justify-between border-b border-white/10 px-4 py-4 sm:px-8">
        <button
          onClick={() => router.push("/dashboard")}
          className="text-sm text-stone-400 hover:text-stone-200"
        >
          &larr; Dashboard
        </button>
        <span className="font-display text-lg font-bold text-pink">Settings</span>
        <div className="w-16" />
      </header>

      <main className="mx-auto max-w-md px-4 py-8">
        <h1 className="mb-6 font-display text-2xl font-bold text-pink">
          Language settings
        </h1>

        {user && (
          <p className="mb-6 text-sm text-stone-400">
            Currently: {getLanguageName(user.nativeLanguage ?? "")} &rarr;{" "}
            {getLanguageName(user.targetLanguage ?? "")} ({user.level.toLowerCase()})
          </p>
        )}

        <div className="mb-6">
          <label className="mb-2 block text-sm font-medium text-stone-400">
            I speak
          </label>
          <div className="grid grid-cols-2 gap-2">
            {LANGUAGES.map((l) => (
              <button
                key={l.code}
                onClick={() => setNativeLang(l.code)}
                className={`rounded-xl px-3 py-2.5 text-sm text-left transition ${
                  nativeLang === l.code
                    ? "bg-butter text-ink font-semibold"
                    : "bg-white/5 hover:bg-white/10"
                }`}
              >
                {l.flag} {l.name}
              </button>
            ))}
          </div>
        </div>

        <div className="mb-6">
          <label className="mb-2 block text-sm font-medium text-stone-400">
            I want to learn
          </label>
          <div className="grid grid-cols-2 gap-2">
            {LANGUAGES.filter((l) => l.code !== nativeLang).map((l) => (
              <button
                key={l.code}
                onClick={() => setTargetLang(l.code)}
                className={`rounded-xl px-3 py-2.5 text-sm text-left transition ${
                  targetLang === l.code
                    ? "bg-butter text-ink font-semibold"
                    : "bg-white/5 hover:bg-white/10"
                }`}
              >
                {l.flag} {l.name}
              </button>
            ))}
          </div>
        </div>

        <div className="mb-8">
          <label className="mb-2 block text-sm font-medium text-stone-400">
            Level
          </label>
          <div className="flex gap-2">
            {LEVELS.map((l) => (
              <button
                key={l.value}
                onClick={() => setLevel(l.value)}
                className={`flex-1 rounded-xl py-2.5 text-sm font-medium transition ${
                  level === l.value
                    ? "bg-butter text-ink"
                    : "bg-white/5 hover:bg-white/10 text-stone-300"
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={handleSave}
          disabled={!nativeLang || !targetLang || nativeLang === targetLang || setLanguageMutation.isPending}
          className="w-full rounded-full bg-lip py-3 font-semibold text-white disabled:opacity-40"
        >
          {setLanguageMutation.isPending ? "Saving..." : "Save changes"}
        </button>

        {setLanguageMutation.error && (
          <p className="mt-3 text-center text-sm text-lip">
            {setLanguageMutation.error.message}
          </p>
        )}
      </main>
    </div>
  );
}
