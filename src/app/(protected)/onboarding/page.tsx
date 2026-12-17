"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "~/trpc/react";
import { LANGUAGES } from "~/lib/languages";

const LEVELS = [
  { value: "BEGINNER" as const, label: "Beginner", desc: "I know very little or nothing" },
  { value: "INTERMEDIATE" as const, label: "Intermediate", desc: "I can hold a basic conversation" },
  { value: "ADVANCED" as const, label: "Advanced", desc: "I want to polish my fluency" },
];

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [nativeLang, setNativeLang] = useState("");
  const [targetLang, setTargetLang] = useState("");
  const [level, setLevel] = useState<"BEGINNER" | "INTERMEDIATE" | "ADVANCED">("BEGINNER");

  const setLanguageMutation = api.user.setLanguage.useMutation({
    onSuccess() {
      router.push("/dashboard");
    },
  });

  function handleFinish() {
    setLanguageMutation.mutate({
      nativeLanguage: nativeLang,
      targetLanguage: targetLang,
      level,
    });
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-ink px-4 text-stone-100">
      <div className="w-full max-w-md">
        <h1 className="mb-2 text-center font-display text-3xl font-bold text-pink">
          Welcome to Yappr
        </h1>
        <p className="mb-8 text-center text-sm text-stone-400">
          Let&apos;s set up your language learning
        </p>

        {/* Progress dots */}
        <div className="mb-8 flex justify-center gap-2">
          {[1, 2, 3].map((s) => (
            <div
              key={s}
              className={`h-2 w-8 rounded-full transition ${
                s <= step ? "bg-butter" : "bg-white/10"
              }`}
            />
          ))}
        </div>

        {step === 1 && (
          <div>
            <h2 className="mb-4 text-lg font-semibold">I speak...</h2>
            <div className="grid grid-cols-2 gap-2">
              {LANGUAGES.map((l) => (
                <button
                  key={l.code}
                  onClick={() => setNativeLang(l.code)}
                  className={`rounded-xl px-4 py-3 text-left transition ${
                    nativeLang === l.code
                      ? "bg-butter text-ink font-semibold"
                      : "bg-white/5 hover:bg-white/10"
                  }`}
                >
                  {l.flag} {l.name}
                </button>
              ))}
            </div>
            <button
              disabled={!nativeLang}
              onClick={() => setStep(2)}
              className="mt-6 w-full rounded-full bg-lip py-3 font-semibold text-white disabled:opacity-40"
            >
              Next
            </button>
          </div>
        )}

        {step === 2 && (
          <div>
            <h2 className="mb-4 text-lg font-semibold">I want to learn...</h2>
            <div className="grid grid-cols-2 gap-2">
              {LANGUAGES.filter((l) => l.code !== nativeLang).map((l) => (
                <button
                  key={l.code}
                  onClick={() => setTargetLang(l.code)}
                  className={`rounded-xl px-4 py-3 text-left transition ${
                    targetLang === l.code
                      ? "bg-butter text-ink font-semibold"
                      : "bg-white/5 hover:bg-white/10"
                  }`}
                >
                  {l.flag} {l.name}
                </button>
              ))}
            </div>
            <div className="mt-6 flex gap-2">
              <button
                onClick={() => setStep(1)}
                className="flex-1 rounded-full bg-white/10 py-3 font-semibold"
              >
                Back
              </button>
              <button
                disabled={!targetLang}
                onClick={() => setStep(3)}
                className="flex-1 rounded-full bg-lip py-3 font-semibold text-white disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div>
            <h2 className="mb-4 text-lg font-semibold">My level</h2>
            <div className="space-y-2">
              {LEVELS.map((l) => (
                <button
                  key={l.value}
                  onClick={() => setLevel(l.value)}
                  className={`w-full rounded-xl px-4 py-4 text-left transition ${
                    level === l.value
                      ? "bg-butter text-ink"
                      : "bg-white/5 hover:bg-white/10"
                  }`}
                >
                  <p className="font-semibold">{l.label}</p>
                  <p className={`text-sm ${level === l.value ? "text-ink/60" : "text-stone-400"}`}>
                    {l.desc}
                  </p>
                </button>
              ))}
            </div>
            <div className="mt-6 flex gap-2">
              <button
                onClick={() => setStep(2)}
                className="flex-1 rounded-full bg-white/10 py-3 font-semibold"
              >
                Back
              </button>
              <button
                disabled={setLanguageMutation.isPending}
                onClick={handleFinish}
                className="flex-1 rounded-full bg-lip py-3 font-semibold text-white disabled:opacity-50"
              >
                {setLanguageMutation.isPending ? "Saving..." : "Start learning"}
              </button>
            </div>
            {setLanguageMutation.error && (
              <p className="mt-3 text-center text-sm text-lip">
                {setLanguageMutation.error.message}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
