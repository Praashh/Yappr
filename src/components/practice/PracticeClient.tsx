"use client";

import { useClerk } from "@clerk/nextjs";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { useLiveTimer } from "~/hooks/use-live-timer";
import { useMicRecorder } from "~/hooks/use-mic-recorder";

import { MouthButton } from "./MouthButton";

type Turn = {
  y?: string;
  said?: string;
  better?: string;
  why?: string;
};

type Scene = {
  name: string;
  turns: Turn[];
};

const NOTE = {
  said: "*Um,* yesterday I go to the, *like,* new office and I was, *uh,* really nervous.",
  better: "Yesterday I went to the new office, and I was really nervous.",
  why: "Use \u201Cwent\u201D because it already happened. The pauses do the job without the fillers.",
};

const SCENES: Scene[] = [
  {
    name: "Caf\u00E9 abroad",
    turns: [
      { y: "Morning! What can I get you?" },
      {
        said: "*Um,* hi, I want, *like,* a coffee and, *uh,* that cake.",
        better: "Hi, could I have a coffee and a slice of that cake, please?",
        why: "\u201CCould I have\u201D sounds friendlier than \u201CI want\u201D when you order.",
      },
      { y: "Of course. Is that to have here or take away?" },
      {
        said: "Here, please. *Uh,* how much it is?",
        better: "Here, please. How much is it?",
        why: "In a question, \u201Cis\u201D comes before \u201Cit\u201D.",
      },
    ],
  },
  {
    name: "Job interview",
    turns: [
      { y: "Tell me about a time you fixed a problem at work." },
      {
        said: "*So,* *um,* our orders was late and I, *like,* made a list.",
        better:
          "Our orders were running late, so I made a list to keep track of them.",
        why: "\u201COrders\u201D is plural, so it takes \u201Cwere\u201D. Saying why you made the list makes the answer clearer.",
      },
      { y: "And what happened after that?" },
      {
        said: "*Um,* after it was more better.",
        better: "After that, things ran much better.",
        why: "\u201CBetter\u201D is already a comparison, so it doesn\u2019t need \u201Cmore\u201D.",
      },
    ],
  },
  {
    name: "Hotel check-in",
    turns: [
      { y: "Welcome! Do you have a reservation with us?" },
      {
        said: "Yeah, *um,* I have book a room, *like,* for, *uh,* two night.",
        better: "Yes, I\u2019ve booked a room for two nights.",
        why: "It\u2019s \u201CI\u2019ve booked\u201D, and two or more takes \u201Cnights\u201D.",
      },
      { y: "Lovely. Could I see your passport, please?" },
      {
        said: "*Uh,* yes, it is here. What time is the breakfast?",
        better: "Yes, here it is. What time is breakfast?",
        why: "Hand something over with \u201Chere it is\u201D. Meals don\u2019t usually need \u201Cthe\u201D.",
      },
    ],
  },
  {
    name: "Small talk",
    turns: [
      { y: "Did you get up to anything nice this weekend?" },
      {
        said: "*Uh,* not much, I just, *um,* go to, *like,* the market.",
        better: "Not much, I just went to the market. How about you?",
        why: "Use \u201Cwent\u201D for the weekend that\u2019s over. Asking back keeps the chat going.",
      },
      { y: "Oh nice, did you buy anything?" },
      {
        said: "*Um,* yes, I buyed some, *like,* flowers.",
        better: "Yes, I bought some flowers.",
        why: "The past of \u201Cbuy\u201D is \u201Cbought\u201D.",
      },
    ],
  },
  {
    name: "Work meeting",
    turns: [
      { y: "Where are we with the launch?" },
      {
        said: "*So,* *uh,* I think we\u2019re, *like,* nearly ready.",
        better: "We\u2019re nearly ready to launch.",
        why: "Starting with the answer makes you sound sure of it.",
      },
      { y: "Good. What\u2019s left to do?" },
      {
        said: "*Um,* we still must to test the, *like,* payment page.",
        better: "We still have to test the payment page.",
        why: "It\u2019s \u201Cmust test\u201D or \u201Chave to test\u201D, not \u201Cmust to\u201D.",
      },
    ],
  },
];

const PLAYBACK_BARS = [
  { h: 12, d: "0.00s" },
  { h: 22, d: "-0.13s" },
  { h: 36, d: "-0.26s" },
  { h: 26, d: "-0.39s" },
  { h: 42, d: "-0.52s" },
  { h: 20, d: "-0.65s" },
  { h: 32, d: "-0.78s" },
  { h: 14, d: "-0.91s" },
  { h: 34, d: "-1.04s" },
  { h: 24, d: "-1.17s" },
  { h: 40, d: "-1.30s" },
  { h: 16, d: "-1.43s" },
  { h: 28, d: "-1.56s" },
  { h: 44, d: "-1.69s" },
  { h: 22, d: "-1.82s" },
  { h: 34, d: "-1.95s" },
  { h: 14, d: "-2.08s" },
  { h: 26, d: "-2.21s" },
  { h: 38, d: "-2.34s" },
  { h: 18, d: "-2.47s" },
  { h: 30, d: "-2.60s" },
  { h: 12, d: "-2.73s" },
];

const FILLER_REGEX = /^(um|uh|er|like|so|basically|literally|actually)[,.!?]*$/i;

const plain = (s: string) => s.replace(/\*/g, "");

function formatReviewWords(markedOrPlain: string) {
  return markedOrPlain.split(/\s+/).filter(Boolean).map((token) => {
    const isMarked = token.startsWith("*") && token.endsWith("*");
    const clean = isMarked ? token.slice(1, -1) : token;
    const isFiller = isMarked || FILLER_REGEX.test(clean);
    return {
      t: clean,
      color: isFiller ? "#C01C0A" : "#3B0A1E",
      strike: isFiller ? "line-through" : "none",
      isFiller,
    };
  });
}

type Phase = "home" | "recording" | "recorded" | "live" | "review";

function getMouthProps(
  phase: Phase,
  mouthLevel: number,
  yapprTalking: boolean,
  running: boolean,
) {
  if (phase === "home") return { open: 0.55, teeth: false, mic: true, bars: false };
  if (phase === "recording") return { open: 0.55 + mouthLevel * 0.45, teeth: true, mic: false, bars: true };
  if (yapprTalking && phase === "live") {
    return { open: running ? mouthLevel : 0.6, teeth: true, mic: false, bars: false };
  }
  return { open: 0.6, teeth: false, mic: false, bars: true };
}

function getMouthLabel(phase: Phase, live: boolean, running: boolean) {
  if (phase === "home") return live ? "Start the conversation" : "Start recording";
  if (phase === "recording") return "Stop recording";
  return running ? "Pause the conversation" : "Carry on with the conversation";
}

function getHint(phase: Phase, live: boolean, running: boolean, yapprTalking: boolean) {
  if (phase === "home") return live ? "Tap to start the conversation" : "Tap to start recording";
  if (phase === "recording") return "Tap to stop";
  if (!running) return "Paused. Tap to carry on";
  return yapprTalking ? "Yappr is talking" : "Your turn, Yappr is listening";
}

function getThemeColors(live: boolean, phase: Phase) {
  const dark = live && (phase === "home" || phase === "live");
  return {
    bg: dark ? "#3B0A1E" : "#FFEDF3",
    fg: dark ? "#fff" : "#3B0A1E",
    btnBg: dark ? "#FFD64A" : "#3B0A1E",
    btnFg: dark ? "#3B0A1E" : "#fff",
    trackBg: dark ? "#61203A" : "#FFCFE0",
  };
}

function buildShownTurns(
  turns: Turn[],
  turnIdx: number,
  stepCount: number,
) {
  return turns.slice(0, turnIdx + 1).map((t, i) => {
    const words = plain(t.y || t.said || "").split(" ");
    const last = i === turnIdx;
    return {
      turnIndex: i,
      text: last
        ? words.slice(0, Math.max(1, stepCount)).join(" ")
        : words.join(" "),
      side: t.y ? ("flex-start" as const) : ("flex-end" as const),
      bg: t.y ? "#fff" : "#FFD64A",
      radius: t.y ? "28px 28px 28px 4px" : "28px 28px 4px 28px",
      fix: !t.y && (!last || stepCount > words.length + 1),
      better: t.better ?? "",
    };
  }).slice(-3);
}

function buildReviewItems(live: boolean, scene: Scene, transcript: string) {
  if (live) {
    return scene.turns
      .filter((t) => t.said)
      .map((t) => ({
        words: formatReviewWords(t.said!),
        better: t.better!,
        why: t.why!,
      }));
  }
  return [
    {
      words: formatReviewWords(transcript || NOTE.said),
      better: transcript
        ? transcript
            .replace(/\b(um|uh|er|like|so|basically)\b,?\s*/gi, "")
            .trim() || NOTE.better
        : NOTE.better,
      why: transcript
        ? "Trimming filler words keeps your sentence direct and easier to follow."
        : NOTE.why,
    },
  ];
}

/* ── Phase sub-components ───────────────────────────────────────────── */

function HomePhase({
  live,
  sceneIdx,
  trackBg,
  setMode,
  setSceneIdx,
}: {
  live: boolean;
  sceneIdx: number;
  trackBg: string;
  setMode: (m: "rec" | "live") => void;
  setSceneIdx: (i: number) => void;
}) {
  return (
    <div className="flex flex-col items-center gap-8 pt-4 text-center">
      <div
        role="group"
        aria-label="Practice mode"
        className="flex justify-center gap-1 rounded-[34px] p-1.5"
        style={{ background: trackBg }}
      >
        <button
          type="button"
          aria-pressed={!live}
          onClick={() => setMode("rec")}
          className="min-h-[52px] rounded-full border-0 font-bold whitespace-nowrap"
          style={{
            fontSize: "clamp(16px, 1.5vw, 18px)",
            padding: "0 clamp(14px, 2vw, 26px)",
            background: live ? "transparent" : "#3B0A1E",
            color: "#fff",
          }}
        >
          Record and review
        </button>
        <button
          type="button"
          aria-pressed={live}
          onClick={() => setMode("live")}
          className="min-h-[52px] rounded-full border-0 font-bold whitespace-nowrap"
          style={{
            fontSize: "clamp(16px, 1.5vw, 18px)",
            padding: "0 clamp(14px, 2vw, 26px)",
            background: live ? "#FFD64A" : "transparent",
            color: "#3B0A1E",
          }}
        >
          Live conversation
        </button>
      </div>

      <div className="flex flex-col items-center gap-3.5 text-center">
        <h1
          className="font-display m-0 leading-none font-black text-balance"
          style={{
            fontStretch: "100%",
            letterSpacing: "-0.015em",
            fontSize: "clamp(40px, 6.4vw, 76px)",
          }}
        >
          {live ? "Talk it through" : "Say anything"}
        </h1>
        <p className="m-0 max-w-[32em] text-[20px] leading-[1.5] text-balance">
          {live
            ? "Pick a situation. Yappr talks back in real time and corrects you as you go."
            : "Record yourself, then ask Yappr to review it and show you a better way to say it."}
        </p>
      </div>

      {live && (
        <div
          role="group"
          aria-label="Situation"
          className="flex flex-wrap justify-center gap-2.5"
        >
          {SCENES.map((s, i) => {
            const on = i === sceneIdx;
            return (
              <button
                key={s.name}
                type="button"
                aria-pressed={on}
                onClick={() => setSceneIdx(i)}
                className="min-h-[48px] rounded-full border-2 px-5 font-semibold"
                style={{
                  borderColor: on ? "#FFB0CE" : "#8A4A64",
                  background: on ? "#FFB0CE" : "transparent",
                  color: on ? "#3B0A1E" : "#fff",
                }}
              >
                {s.name}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function RecordingPhase({
  clock,
  transcript,
  micError,
}: {
  clock: string;
  transcript: string;
  micError: string | null;
}) {
  return (
    <div className="flex min-h-[250px] flex-col items-center gap-5 pt-10 text-center">
      <p role="status" className="m-0 text-[20px] font-semibold">
        Recording, {clock}
      </p>
      <p
        className="m-0 max-w-[24em] font-medium text-balance"
        style={{ fontSize: "clamp(24px, 3vw, 36px)", lineHeight: 1.35 }}
      >
        {transcript || "Go ahead, Yappr is listening\u2026"}
      </p>
      {micError && (
        <p className="m-0 max-w-[28em] text-[16px] font-semibold text-[#D4220E]">
          {micError}
        </p>
      )}
    </div>
  );
}

function RecordedPhase({
  clock,
  transcript,
  audioUrl,
  ticks,
  btnBg,
  btnFg,
  fg,
  onReview,
  onRecordAgain,
}: {
  clock: string;
  transcript: string;
  audioUrl: string | null;
  ticks: number;
  btnBg: string;
  btnFg: string;
  fg: string;
  onReview: () => void;
  onRecordAgain: () => void;
}) {
  const [playing, setPlaying] = useState(false);
  const pbTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      if (pbTimerRef.current) clearTimeout(pbTimerRef.current);
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, [audioUrl]);

  const handlePlayback = () => {
    if (playing) {
      if (pbTimerRef.current) clearTimeout(pbTimerRef.current);
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
      setPlaying(false);
      return;
    }

    setPlaying(true);
    if (audioUrl) {
      const audio = new Audio(audioUrl);
      audioRef.current = audio;
      audio.onended = () => setPlaying(false);
      audio.onerror = () => setPlaying(false);
      void audio.play().catch(() => setPlaying(false));
    } else {
      pbTimerRef.current = setTimeout(
        () => setPlaying(false),
        Math.max(1500, ticks * 200),
      );
    }
  };

  return (
    <div className="my-auto flex flex-col items-center gap-9 pt-8 pb-16 text-center">
      <h1
        className="font-display m-0 leading-none font-black text-balance"
        style={{
          fontStretch: "100%",
          letterSpacing: "-0.015em",
          fontSize: "clamp(38px, 5.6vw, 68px)",
        }}
      >
        Got it. Ready for a review?
      </h1>

      <div
        className={`${playing ? "playing" : "still"} box-border flex w-full max-w-[560px] items-center gap-5 rounded-[32px_32px_4px_32px] bg-[#FFD64A] py-5 pr-7 pl-5 text-[#3B0A1E]`}
      >
        <button
          type="button"
          aria-label={playing ? "Stop playback" : "Play your recording"}
          onClick={handlePlayback}
          className="grid h-16 w-16 flex-none place-items-center rounded-full border-0 bg-[#3B0A1E] text-white"
        >
          <svg
            width="26"
            height="26"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <path
              d={
                playing
                  ? "M6 5h4v14H6zM14 5h4v14h-4z"
                  : "M8 4.5v15l12-7.5z"
              }
            />
          </svg>
        </button>

        <div
          aria-hidden="true"
          className="flex h-12 min-w-0 flex-1 items-center justify-between overflow-hidden text-[#D4220E]"
        >
          {PLAYBACK_BARS.map((bar) => (
            <span
              key={bar.d}
              className="bar w-[5px] rounded-[3px] bg-current"
              style={{ height: bar.h, animationDelay: bar.d }}
            />
          ))}
        </div>

        <span className="font-bold tabular-nums">{clock}</span>
      </div>

      {!transcript && !audioUrl && (
        <p className="m-0 text-[16px] text-[#3B0A1E]/75">
          We couldn&apos;t hear audio &mdash; review will show a sample analysis.
        </p>
      )}

      <div className="flex flex-wrap justify-center gap-3.5">
        <button
          type="button"
          className="cta inline-flex min-h-[56px] items-center justify-center gap-2.5 rounded-full border-0 px-7 text-[18px] font-bold"
          onClick={onReview}
          style={{ background: btnBg, color: btnFg }}
        >
          Review my recording
        </button>
        <button
          type="button"
          className="cta inline-flex min-h-[56px] items-center justify-center gap-2.5 rounded-full border-2 border-current bg-transparent px-7 text-[18px] font-bold"
          onClick={onRecordAgain}
          style={{ color: fg }}
        >
          Record again
        </button>
      </div>
    </div>
  );
}

function LivePhase({
  shownTurns,
  btnBg,
  btnFg,
  onEndReview,
}: {
  shownTurns: { turnIndex: number; text: string; side: "flex-start" | "flex-end"; bg: string; radius: string; fix: boolean; better: string }[];
  btnBg: string;
  btnFg: string;
  onEndReview: () => void;
}) {
  return (
    <div className="flex flex-1 flex-col justify-between gap-7 pt-7">
      <div className="mx-auto flex w-full max-w-[720px] flex-col gap-4">
        {shownTurns.map((t) => (
          <div
            key={t.turnIndex}
            className="flex max-w-[86%] flex-col gap-2.5"
            style={{ alignSelf: t.side, alignItems: t.side }}
          >
            <p
              className="m-0 px-6 py-[18px] text-[20px] leading-[1.4] font-medium text-[#3B0A1E]"
              style={{ borderRadius: t.radius, background: t.bg }}
            >
              {t.text}
            </p>
            {t.fix && (
              <p className="pop m-0 px-1.5 text-right text-[18px] leading-[1.4] text-[#FFB0CE]">
                Better: <strong className="text-white">{t.better}</strong>
              </p>
            )}
          </div>
        ))}
      </div>

      <div className="flex justify-center">
        <button
          type="button"
          className="cta inline-flex min-h-[56px] items-center justify-center gap-2.5 rounded-full border-0 px-7 text-[18px] font-bold"
          onClick={onEndReview}
          style={{ background: btnBg, color: btnFg }}
        >
          End and review
        </button>
      </div>
    </div>
  );
}

function ReviewPhase({
  reviewItems,
  scores,
  btnBg,
  btnFg,
  fg,
  onTryAgain,
  onBackToPractice,
}: {
  reviewItems: { words: { t: string; color: string; strike: string; isFiller: boolean }[]; better: string; why: string }[];
  scores: { name: string; v: number; w: string }[];
  btnBg: string;
  btnFg: string;
  fg: string;
  onTryAgain: () => void;
  onBackToPractice: () => void;
}) {
  return (
    <div className="flex flex-col gap-12 pt-6">
      <h1
        className="font-display m-0 leading-none font-black text-balance"
        style={{
          fontStretch: "100%",
          letterSpacing: "-0.015em",
          fontSize: "clamp(38px, 5.6vw, 68px)",
        }}
      >
        Here&apos;s a better way to say it
      </h1>

      {reviewItems.map((r) => (
        <div
          key={r.better}
          className="grid gap-x-12 gap-y-6"
          style={{
            gridTemplateColumns:
              "repeat(auto-fit, minmax(min(380px, 100%), 1fr))",
          }}
        >
          <div className="flex flex-col gap-2.5">
            <h2 className="m-0 text-[18px] font-semibold">You said</h2>
            <p
              className="m-0 font-medium"
              style={{
                fontSize: "clamp(21px, 2.1vw, 27px)",
                lineHeight: 1.4,
              }}
            >
              {r.words.map((w, wIdx) => (
                <span
                  key={`word-${wIdx}`}
                  style={{
                    display: "inline-block",
                    marginRight: ".27em",
                    color: w.color,
                    textDecoration: w.strike,
                  }}
                >
                  {w.t}
                </span>
              ))}
            </p>
          </div>

          <div className="-mt-2 flex flex-col gap-2.5 rounded-[32px_32px_32px_4px] bg-[#FFD64A] px-7 py-6">
            <h2 className="m-0 text-[18px] font-semibold">
              Yappr suggests
            </h2>
            <p
              className="m-0 font-bold"
              style={{
                fontSize: "clamp(21px, 2.1vw, 27px)",
                lineHeight: 1.4,
              }}
            >
              {r.better}
            </p>
            <p className="mt-1.5 mb-0 leading-[1.5]">{r.why}</p>
          </div>
        </div>
      ))}

      <dl
        className="m-0 grid gap-6"
        style={{
          gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
        }}
      >
        {scores.map((s) => (
          <div key={s.name} className="flex flex-col gap-1">
            <dt
              className="font-display text-[28px] leading-[1.1] font-black whitespace-nowrap"
              style={{ fontStretch: s.w }}
            >
              {s.name}
            </dt>
            <dd
              className="font-display m-0 text-[48px] leading-none font-black text-[#D4220E]"
              style={{ fontStretch: "85%" }}
            >
              {s.v}
            </dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-wrap gap-3.5">
        <button
          type="button"
          className="cta inline-flex min-h-[56px] items-center justify-center gap-2.5 rounded-full border-0 px-7 text-[18px] font-bold"
          onClick={onTryAgain}
          style={{ background: btnBg, color: btnFg }}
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
          Try it again
        </button>
        <button
          type="button"
          className="cta inline-flex min-h-[56px] items-center justify-center gap-2.5 rounded-full border-2 border-current bg-transparent px-7 text-[18px] font-bold"
          onClick={onBackToPractice}
          style={{ color: fg }}
        >
          Back to practice
        </button>
      </div>
    </div>
  );
}

/* ── Main component ─────────────────────────────────────────────────── */

export function PracticeClient() {
  const { signOut } = useClerk();

  const [mode, setMode] = useState<"rec" | "live">("rec");
  const [phase, setPhase] = useState<Phase>("home");
  const [sceneIdx, setSceneIdx] = useState(0);
  const [turnIdx, setTurnIdx] = useState(0);
  const [stepCount, setStepCount] = useState(0);
  const [ticks, setTicks] = useState(0);
  const [running, setRunning] = useState(false);

  const mic = useMicRecorder();
  const liveTimer = useLiveTimer({
    setRunning,
    setPhase,
    setTurnIdx,
    setStepCount,
    setTicks,
    setMouthLevel: mic.setMouthLevel,
  });

  const recTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopAll = useCallback(() => {
    liveTimer.clearTimer();
    if (recTimerRef.current) {
      clearInterval(recTimerRef.current);
      recTimerRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    mic.stopMedia();
    setRunning(false);
  }, [liveTimer, mic]);

  const stopAllRef = useRef(stopAll);
  stopAllRef.current = stopAll;
  useEffect(() => () => stopAllRef.current(), []);

  useEffect(() => {
    return () => {
      if (mic.audioUrl) URL.revokeObjectURL(mic.audioUrl);
    };
  }, [mic.audioUrl]);

  const startRecording = useCallback(() => {
    stopAll();
    mic.resetForRecording();
    setMode("rec");
    setPhase("recording");
    setStepCount(0);
    setTicks(0);
    setRunning(true);

    void mic.startCapture();

    recTimerRef.current = setInterval(() => {
      setTicks((prev) => prev + 1);
      setStepCount((prev) => prev + 1);
      if (!mic.hasStream()) {
        mic.setMouthLevel(0.35 + Math.random() * 0.65);
      }
    }, 200);
  }, [mic, stopAll]);

  const startConversation = useCallback(() => {
    stopAll();
    setMode("live");
    setPhase("live");
    setTurnIdx(0);
    setStepCount(0);
    setTicks(0);
    liveTimer.startLiveTimer(SCENES[sceneIdx]!.turns, 0, 0);
  }, [sceneIdx, liveTimer, stopAll]);

  const handleTapMouth = () => {
    if (phase === "home") {
      if (mode === "live") startConversation();
      else startRecording();
      return;
    }
    if (phase === "recording") {
      stopAll();
      setPhase("recorded");
      return;
    }
    if (phase === "live") {
      if (running) {
        liveTimer.clearTimer();
        if (typeof window !== "undefined" && "speechSynthesis" in window) {
          window.speechSynthesis.cancel();
        }
        setRunning(false);
      } else {
        liveTimer.startLiveTimer(SCENES[sceneIdx]!.turns, turnIdx, stepCount);
      }
    }
  };

  const live = mode === "live";
  const { bg, fg, btnBg, btnFg, trackBg } = getThemeColors(live, phase);

  const currentScene = SCENES[sceneIdx]!;
  const activeTurn = currentScene.turns[turnIdx];
  const yapprTalking = Boolean(activeTurn?.y);

  const isHome = phase === "home";
  const isRecording = phase === "recording";
  const isRecorded = phase === "recorded";
  const isLive = phase === "live";
  const isReview = phase === "review";
  const showMouth = isHome || isRecording || isLive;

  const secs = Math.round(ticks / 5);
  const clock = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;

  const shownTurns = buildShownTurns(currentScene.turns, turnIdx, stepCount);

  const reviewItems = buildReviewItems(live, currentScene, mic.transcript);

  const fillerCount = reviewItems.reduce(
    (sum, item) => sum + item.words.filter((w) => w.isFiller).length,
    0,
  );

  const scores = [
    { name: "Fluency", v: Math.max(55, 82 - fillerCount * 4), w: "104%" },
    { name: "Grammar", v: 74, w: "92%" },
    { name: "Clarity", v: Math.max(60, 86 - fillerCount * 3), w: "118%" },
    { name: "Filler words", v: fillerCount, w: "80%" },
  ];

  const mouthProps = getMouthProps(phase, mic.mouthLevel, yapprTalking, running);
  const mouthLabel = getMouthLabel(phase, live, running);
  const hint = getHint(phase, live, running, yapprTalking);

  return (
    <div
      className="yappr-focus-light box-border flex min-h-screen flex-col px-6 pb-12 text-[18px]"
      style={{ background: bg, color: fg }}
    >
      <header className="mx-auto flex min-h-[88px] w-full max-w-[1200px] items-center justify-between gap-4">
        <Link
          className="plain font-display text-[28px] leading-[44px] font-black no-underline"
          href="/"
          style={{ fontStretch: "120%", color: fg }}
        >
          Yappr
        </Link>
        <button
          type="button"
          onClick={() => signOut({ redirectUrl: "/" })}
          className="plain border-0 bg-transparent py-2.5 font-semibold"
          style={{ color: fg }}
        >
          Log out
        </button>
      </header>

      <main className="mx-auto flex w-full max-w-[960px] flex-1 flex-col">
        {isHome && (
          <HomePhase
            live={live}
            sceneIdx={sceneIdx}
            trackBg={trackBg}
            setMode={setMode}
            setSceneIdx={setSceneIdx}
          />
        )}

        {isRecording && (
          <RecordingPhase
            clock={clock}
            transcript={mic.transcript}
            micError={mic.micError}
          />
        )}

        {isRecorded && (
          <RecordedPhase
            clock={clock}
            transcript={mic.transcript}
            audioUrl={mic.audioUrl}
            ticks={ticks}
            btnBg={btnBg}
            btnFg={btnFg}
            fg={fg}
            onReview={() => setPhase("review")}
            onRecordAgain={startRecording}
          />
        )}

        {showMouth && (
          <div
            className="flex flex-col items-center gap-3.5 text-center"
            style={{ paddingTop: isLive ? "0px" : "28px" }}
          >
            <MouthButton
              open={mouthProps.open}
              teeth={mouthProps.teeth}
              mic={mouthProps.mic}
              bars={mouthProps.bars}
              label={mouthLabel}
              width={isLive ? "230px" : "340px"}
              onClick={handleTapMouth}
            />
            <p role="status" className="m-0 text-[20px] font-bold">
              {hint}
            </p>
          </div>
        )}

        {isLive && (
          <LivePhase
            shownTurns={shownTurns}
            btnBg={btnBg}
            btnFg={btnFg}
            onEndReview={() => {
              stopAll();
              setPhase("review");
            }}
          />
        )}

        {isReview && (
          <ReviewPhase
            reviewItems={reviewItems}
            scores={scores}
            btnBg={btnBg}
            btnFg={btnFg}
            fg={fg}
            onTryAgain={live ? startConversation : startRecording}
            onBackToPractice={() => {
              stopAll();
              setPhase("home");
            }}
          />
        )}
      </main>
    </div>
  );
}
