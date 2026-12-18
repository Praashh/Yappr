"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { api } from "~/trpc/react";
import { captureClientEvent } from "~/lib/posthog-client";
import {
  DISPLAY_FONT,
  ALL_UI_LANGUAGE_CODES,
  LANGUAGES_UI,
  buildLips,
  getLanguageUI,
  useLanguageFonts,
} from "~/lib/language-ui";

type LevelValue = "BEGINNER" | "INTERMEDIATE" | "ADVANCED";

const LEVELS: {
  value: LevelValue;
  name: string;
  about: string;
  width: string;
}[] = [
  {
    value: "BEGINNER",
    name: "Beginner",
    about: "I’m starting from zero, or I know a few words.",
    width: "85%",
  },
  {
    value: "INTERMEDIATE",
    name: "Intermediate",
    about: "I can get through a simple conversation.",
    width: "105%",
  },
  {
    value: "ADVANCED",
    name: "Advanced",
    about: "I can talk about most things and want to sound natural.",
    width: "128%",
  },
];

export default function OnboardingPage() {
  return (
    <Suspense>
      <OnboardingContent />
    </Suspense>
  );
}

function OnboardingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isEdit = searchParams.get("edit") === "1";

  const userQuery = api.user.me.useQuery();
  const user = userQuery.data;

  const [step, setStep] = useState<0 | 1 | 2 | 3>(0);
  const [speak, setSpeak] = useState("");
  const [learn, setLearn] = useState("");
  const [level, setLevel] = useState<LevelValue | "">("");
  const [initialized, setInitialized] = useState(false);

  const headingRef = useRef<HTMLHeadingElement>(null);
  const movedRef = useRef(false);

  useLanguageFonts(ALL_UI_LANGUAGE_CODES);

  useEffect(() => {
    if (!user || initialized) return;
    if (isEdit && user.nativeLanguage) {
      setSpeak(user.nativeLanguage);
      setLearn(user.targetLanguage ?? "");
      setLevel((user.level as LevelValue) ?? "");
      setStep(0);
    }
    setInitialized(true);
  }, [user, isEdit, initialized]);

  useEffect(() => {
    if (movedRef.current && headingRef.current) {
      movedRef.current = false;
      headingRef.current.focus({ preventScroll: true });
    }
  }, [step]);

  const setLanguageMutation = api.user.setLanguage.useMutation();

  function go(nextStep: 0 | 1 | 2 | 3) {
    movedRef.current = true;
    setStep(nextStep);
  }

  function answer(patch: {
    speak?: string;
    learn?: string;
    level?: LevelValue;
  }) {
    const nextSpeak = patch.speak !== undefined ? patch.speak : speak;
    let nextLearn = patch.learn !== undefined ? patch.learn : learn;
    const nextLevel = patch.level !== undefined ? patch.level : level;

    if (nextLearn && nextLearn === nextSpeak) {
      nextLearn = "";
    }

    setSpeak(nextSpeak);
    setLearn(nextLearn);
    setLevel(nextLevel);
    movedRef.current = true;

    if (!nextSpeak) setStep(0);
    else if (!nextLearn) setStep(1);
    else if (!nextLevel) setStep(2);
    else setStep(3);
  }

  async function saveAndGo(destination: "/coach" | "/dashboard") {
    if (!speak || !learn || !level || setLanguageMutation.isPending) return;
    try {
      await setLanguageMutation.mutateAsync({
        nativeLanguage: speak,
        targetLanguage: learn,
        level,
      });
      captureClientEvent("onboarding_completed", {
        nativeLanguage: speak,
        targetLanguage: learn,
        level,
        isEdit,
        destination,
      });
      router.push(destination);
    } catch {
      // Error surfaced via setLanguageMutation.error
    }
  }

  const speakLang = speak ? getLanguageUI(speak) : null;
  const learnLang = learn ? getLanguageUI(learn) : null;

  const progress = step < 3 ? `Question ${step + 1} of 3` : "All set";
  const titles = [
    "What do you speak at home?",
    "What do you want to speak?",
    learnLang ? `How’s your ${learnLang.en}?` : "How much do you know?",
    "That’s everything",
  ];
  const helps = [
    "Yappr explains things in this language.",
    "You can change this later.",
    "Pick the closest one. You can change it any time.",
    "Here’s your first word. Ready to say it out loud?",
  ];

  const levelDisplay =
    level === "BEGINNER"
      ? "a beginner"
      : level === "INTERMEDIATE"
        ? "intermediate"
        : level === "ADVANCED"
          ? "advanced"
          : "";

  const said = [
    {
      index: 0 as const,
      lead: "I speak",
      value: speakLang?.en ?? "",
      edit: "Change the language you speak",
    },
    {
      index: 1 as const,
      lead: "I’m learning",
      value: learnLang?.en ?? "",
      edit: "Change the language you’re learning",
    },
    {
      index: 2 as const,
      lead: "I’m",
      value: levelDisplay,
      edit: "Change your level",
    },
  ];

  const openAmounts = [0.04, 0.3, 0.6, 1] as const;
  const m = buildLips(openAmounts[step]);
  const teethOpacity = step > 1 ? 1 : 0;

  return (
    <div
      className="yappr-focus-light flex min-h-screen flex-col bg-[#FFB0CE] px-6 pb-12 text-[#3B0A1E]"
      style={{ fontSize: 18 }}
    >
      <style>{`
        .ob-opt { transition: scale 0.15s; }
        .ob-opt:hover { scale: 1.025; }
        .ob-opt:active { scale: 0.97; }
        .ob-edit:hover { background: #FFE690 !important; }
        .ob-lip { transition: d 0.5s cubic-bezier(.2,.9,.3,1.3); }
        .ob-pop { animation: ob-pop 0.45s cubic-bezier(.2,.9,.3,1.3) both; }
        @keyframes ob-pop { from { transform: scale(.8); opacity: 0; } }
        @media (max-width: 860px) { .ob-face { display: none; } }
        @media (prefers-reduced-motion: reduce) {
          .ob-lip, .ob-opt, .cta { transition: none !important; }
          .ob-pop { animation: none !important; }
        }
      `}</style>

      <header className="mx-auto flex min-h-[68px] w-full max-w-[1200px] items-center justify-between gap-4 md:min-h-[88px]">
        <span
          className="font-display text-[28px] font-black leading-[44px]"
          style={{ fontStretch: "120%" }}
        >
          Yappr
        </span>
        <p role="status" className="m-0 font-semibold">
          {progress}
        </p>
      </header>

      <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-wrap content-start items-start gap-[26px] md:content-normal md:items-center md:gap-x-[72px] md:gap-y-9">
        {/* Left column: dynamic sentence + reactive mouth */}
        <div className="flex min-w-0 flex-[1_1_100%] flex-col items-center gap-[26px] md:flex-[1_1_360px]">
          <div
            className="font-display flex w-full flex-col gap-1.5 rounded-[44px_44px_44px_6px] bg-white text-[23px] leading-[1.25] font-black md:text-[clamp(25px,2.7vw,36px)] md:leading-[1.3]"
            style={{
              padding: "clamp(22px, 2.6vw, 34px) clamp(24px, 2.8vw, 36px)",
              fontStretch: "100%",
            }}
          >
            {said.map((p) => {
              const active = Boolean(p.value) || p.index === step;
              const tone = active ? "#3B0A1E" : "#8A5A6E";
              const fill = p.index === step ? "#FFD64A" : "#FFD9E6";
              return (
                <p key={p.index} className="m-0" style={{ color: tone }}>
                  {p.lead}{" "}
                  {p.value ? (
                    <button
                      type="button"
                      className="ob-edit min-h-[44px] rounded-[14px] border-0 bg-[#FFD64A] px-3 text-[#3B0A1E]"
                      aria-label={p.edit}
                      onClick={() => go(p.index)}
                      style={{ font: "inherit", lineHeight: 1.2 }}
                    >
                      {p.value}
                    </button>
                  ) : (
                    <span
                      aria-hidden="true"
                      className="inline-block h-[1.05em] w-[3.6em] rounded-[12px] align-[-0.16em]"
                      style={{ background: fill }}
                    />
                  )}
                </p>
              );
            })}
          </div>

          <div
            className="ob-face"
            style={{ width: "clamp(180px, 24vw, 320px)" }}
          >
            <svg
              viewBox="0 0 400 260"
              aria-hidden="true"
              className="block h-auto w-full overflow-visible"
            >
              <defs>
                <clipPath id="ob-cut">
                  <path className="ob-lip" d={m.inner} />
                </clipPath>
              </defs>
              <path className="ob-lip" d={m.outer} fill="#D4220E" />
              <path className="ob-lip" d={m.inner} fill="#3B0A1E" />
              <g clipPath="url(#ob-cut)">
                <ellipse
                  cx="200"
                  cy={m.tongue}
                  rx="84"
                  ry="34"
                  fill="#FF7DAE"
                />
                <g opacity={teethOpacity}>
                  {[87, 125, 163, 201, 239, 277].map((x) => (
                    <rect
                      key={x}
                      x={x}
                      y={m.ty}
                      width="35"
                      height="62"
                      rx="11"
                      fill="#fff"
                    />
                  ))}
                </g>
              </g>
            </svg>
          </div>
        </div>

        {/* Right column: question & options */}
        <section className="flex min-w-0 flex-[1.35_1_440px] flex-col gap-[18px] md:gap-[26px]">
          <div className="flex flex-col gap-2.5">
            <h1
              ref={headingRef}
              tabIndex={-1}
              className="font-display m-0 text-[30px] leading-none font-black tracking-[-0.015em] outline-none md:text-[clamp(34px,4.4vw,58px)]"
              style={{
                fontStretch: "100%",
                textWrap: "balance",
              }}
            >
              {titles[step]}
            </h1>
            <p className="m-0 text-[19px] leading-[1.5]">{helps[step]}</p>
          </div>

          {step < 2 && (
            <div
              role="group"
              aria-label={titles[step]}
              className="grid gap-2.5"
              style={{
                gridTemplateColumns:
                  "repeat(auto-fill, minmax(min(150px, 100%), 1fr))",
              }}
            >
              {LANGUAGES_UI.filter((l) => step !== 1 || l.id !== speak).map(
                (l) => {
                  const isLearnStep = step === 1;
                  const on = (isLearnStep ? learn : speak) === l.id;
                  const top = isLearnStep ? l.hi : l.name;
                  const sub =
                    isLearnStep || l.name !== l.en ? l.en : l.hi;
                  return (
                    <button
                      key={l.id}
                      type="button"
                      className="ob-opt flex min-h-[78px] flex-col justify-center gap-0.5 rounded-[24px_24px_24px_6px] border-0 px-4 py-2.5 text-left md:min-h-[92px] md:px-[18px] md:py-3"
                      aria-pressed={on}
                      onClick={() =>
                        answer(isLearnStep ? { learn: l.id } : { speak: l.id })
                      }
                      style={{
                        background: on ? "#3B0A1E" : "#fff",
                        color: on ? "#fff" : "#3B0A1E",
                      }}
                    >
                      <span
                        lang={l.id}
                        className="font-extrabold leading-[1.3]"
                        style={{
                          fontFamily: l.font,
                          fontSize: "clamp(20px, 1.9vw, 24px)",
                        }}
                      >
                        {top}
                      </span>
                      <span
                        lang="en"
                        className="text-[17px] font-semibold leading-[1.3]"
                      >
                        {sub}
                      </span>
                    </button>
                  );
                },
              )}
            </div>
          )}

          {step === 2 && (
            <div
              role="group"
              aria-label={titles[step]}
              className="flex flex-col gap-3"
            >
              {LEVELS.map((l) => {
                const on = level === l.value;
                return (
                  <button
                    key={l.value}
                    type="button"
                    className="ob-opt flex min-h-[92px] flex-col justify-center gap-1 rounded-[30px_30px_30px_6px] border-0 px-[22px] py-3.5 text-left md:min-h-[104px] md:px-[26px] md:py-4"
                    aria-pressed={on}
                    onClick={() => answer({ level: l.value })}
                    style={{
                      background: on ? "#3B0A1E" : "#fff",
                      color: on ? "#fff" : "#3B0A1E",
                    }}
                  >
                    <span
                      className="font-display text-[27px] font-black leading-[1.15]"
                      style={{ fontStretch: l.width }}
                    >
                      {l.name}
                    </span>
                    <span className="text-[18px] font-medium leading-[1.4]">
                      {l.about}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {step === 3 && learnLang && (
            <div className="flex flex-col items-start gap-[26px]">
              <div className="ob-pop rounded-[44px_44px_44px_6px] bg-[#3B0A1E] px-9 pb-6 pt-5 text-white">
                <p
                  lang={learnLang.id}
                  dir={learnLang.dir}
                  className="m-0 font-extrabold leading-[1.3]"
                  style={{
                    fontFamily: learnLang.font || DISPLAY_FONT,
                    fontSize: "clamp(52px, 6.4vw, 88px)",
                  }}
                >
                  {learnLang.hi}
                </p>
                <p className="m-0 text-[19px] leading-[1.4] text-[#FFB0CE]">
                  &ldquo;Hello&rdquo; in {learnLang.en}
                </p>
              </div>

              {setLanguageMutation.error && (
                <p role="alert" className="m-0 text-base font-semibold text-[#D4220E]">
                  {setLanguageMutation.error.message}
                </p>
              )}

              <div className="flex w-full flex-wrap gap-3 md:w-auto">
                <button
                  type="button"
                  disabled={setLanguageMutation.isPending}
                  onClick={() => saveAndGo("/coach")}
                  className="cta cta-light inline-flex min-h-[64px] w-full items-center justify-center gap-3 rounded-full border-0 bg-[#FFD64A] px-[34px] text-[21px] font-bold text-[#3B0A1E] disabled:opacity-60 md:w-auto"
                >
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
                  {setLanguageMutation.isPending
                    ? "Saving..."
                    : "Start my first lesson"}
                </button>
                <button
                  type="button"
                  disabled={setLanguageMutation.isPending}
                  onClick={() => saveAndGo("/dashboard")}
                  className="plain inline-flex min-h-[64px] items-center border-0 bg-transparent px-2 font-bold text-[#3B0A1E] disabled:opacity-60"
                >
                  Look around first
                </button>
              </div>
            </div>
          )}

          {step > 0 && (
            <button
              type="button"
              onClick={() => go((step - 1) as 0 | 1 | 2)}
              className="plain inline-flex min-h-[48px] items-center gap-1.5 self-start border-0 bg-transparent pr-2 font-bold text-[#3B0A1E]"
            >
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
                <path d="M14.5 6l-6 6 6 6" />
              </svg>
              Back
            </button>
          )}
        </section>
      </main>
    </div>
  );
}
