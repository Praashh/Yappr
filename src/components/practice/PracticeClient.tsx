"use client";

import { useClerk } from "@clerk/nextjs";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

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
  why: "Use “went” because it already happened. The pauses do the job without the fillers.",
};

const SCENES: Scene[] = [
  {
    name: "Café abroad",
    turns: [
      { y: "Morning! What can I get you?" },
      {
        said: "*Um,* hi, I want, *like,* a coffee and, *uh,* that cake.",
        better: "Hi, could I have a coffee and a slice of that cake, please?",
        why: "“Could I have” sounds friendlier than “I want” when you order.",
      },
      { y: "Of course. Is that to have here or take away?" },
      {
        said: "Here, please. *Uh,* how much it is?",
        better: "Here, please. How much is it?",
        why: "In a question, “is” comes before “it”.",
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
        why: "“Orders” is plural, so it takes “were”. Saying why you made the list makes the answer clearer.",
      },
      { y: "And what happened after that?" },
      {
        said: "*Um,* after it was more better.",
        better: "After that, things ran much better.",
        why: "“Better” is already a comparison, so it doesn’t need “more”.",
      },
    ],
  },
  {
    name: "Hotel check-in",
    turns: [
      { y: "Welcome! Do you have a reservation with us?" },
      {
        said: "Yeah, *um,* I have book a room, *like,* for, *uh,* two night.",
        better: "Yes, I’ve booked a room for two nights.",
        why: "It’s “I’ve booked”, and two or more takes “nights”.",
      },
      { y: "Lovely. Could I see your passport, please?" },
      {
        said: "*Uh,* yes, it is here. What time is the breakfast?",
        better: "Yes, here it is. What time is breakfast?",
        why: "Hand something over with “here it is”. Meals don’t usually need “the”.",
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
        why: "Use “went” for the weekend that’s over. Asking back keeps the chat going.",
      },
      { y: "Oh nice, did you buy anything?" },
      {
        said: "*Um,* yes, I buyed some, *like,* flowers.",
        better: "Yes, I bought some flowers.",
        why: "The past of “buy” is “bought”.",
      },
    ],
  },
  {
    name: "Work meeting",
    turns: [
      { y: "Where are we with the launch?" },
      {
        said: "*So,* *uh,* I think we’re, *like,* nearly ready.",
        better: "We’re nearly ready to launch.",
        why: "Starting with the answer makes you sound sure of it.",
      },
      { y: "Good. What’s left to do?" },
      {
        said: "*Um,* we still must to test the, *like,* payment page.",
        better: "We still have to test the payment page.",
        why: "It’s “must test” or “have to test”, not “must to”.",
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

type SpeechRecognitionLike = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
};

export function PracticeClient() {
  const { signOut } = useClerk();

  const [mode, setMode] = useState<"rec" | "live">("rec");
  const [phase, setPhase] = useState<"home" | "recording" | "recorded" | "live" | "review">("home");
  const [sceneIdx, setSceneIdx] = useState(0);
  const [turnIdx, setTurnIdx] = useState(0);
  const [stepCount, setStepCount] = useState(0);
  const [ticks, setTicks] = useState(0);
  const [mouthLevel, setMouthLevel] = useState(0.55);
  const [running, setRunning] = useState(false);
  const [playing, setPlaying] = useState(false);

  const [transcript, setTranscript] = useState("");
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [micError, setMicError] = useState<string | null>(null);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pbTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const levelRafRef = useRef<number>(0);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const stopMedia = useCallback(() => {
    if (levelRafRef.current) {
      cancelAnimationFrame(levelRafRef.current);
      levelRafRef.current = 0;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
  }, []);

  const stopAll = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (pbTimerRef.current) {
      clearTimeout(pbTimerRef.current);
      pbTimerRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    stopMedia();
    setRunning(false);
    setPlaying(false);
  }, [stopMedia]);

  useEffect(() => {
    return () => {
      stopAll();
    };
  }, [stopAll]);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const startMicCapture = useCallback(async () => {
    setMicError(null);
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const chunks: BlobPart[] = [];
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      recorder.onstop = () => {
        if (chunks.length > 0) {
          const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
          const url = URL.createObjectURL(blob);
          setAudioUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            return url;
          });
        }
      };
      recorder.start();

      // Volume meter so the mouth opens wider while speaking
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);

        const updateLevel = () => {
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (const val of data) sum += val;
          const avg = sum / data.length;
          const norm = Math.min(1, Math.max(0.35, avg / 55));
          setMouthLevel(norm);
          levelRafRef.current = requestAnimationFrame(updateLevel);
        };
        levelRafRef.current = requestAnimationFrame(updateLevel);
      }

      // Live Web Speech API captions when supported
      const SpeechRec =
        (
          window as unknown as {
            SpeechRecognition?: new () => SpeechRecognitionLike;
            webkitSpeechRecognition?: new () => SpeechRecognitionLike;
          }
        ).SpeechRecognition ||
        (
          window as unknown as {
            webkitSpeechRecognition?: new () => SpeechRecognitionLike;
          }
        ).webkitSpeechRecognition;

      if (SpeechRec) {
        const rec = new SpeechRec();
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang = "en-US";
        rec.onresult = (event) => {
          let text = "";
          for (let i = 0; i < event.results.length; i++) {
            const res = event.results[i];
            if (res?.[0]?.transcript) {
              text += res[0].transcript + " ";
            }
          }
          setTranscript(text.trim());
        };
        rec.onerror = () => {
          // Ignore browser speech recognition errors gracefully
        };
        rec.start();
        recognitionRef.current = rec;
      }
    } catch {
      setMicError(
        "Microphone access is blocked. Allow mic permission in your browser to record your voice.",
      );
    }
  }, []);

  const startRecording = useCallback(() => {
    stopAll();
    setMode("rec");
    setPhase("recording");
    setStepCount(0);
    setTicks(0);
    setTranscript("");
    setAudioUrl(null);
    setRunning(true);

    void startMicCapture();

    timerRef.current = setInterval(() => {
      setTicks((prev) => prev + 1);
      setStepCount((prev) => prev + 1);
      if (!streamRef.current) {
        setMouthLevel(0.35 + Math.random() * 0.65);
      }
    }, 200);
  }, [startMicCapture, stopAll]);

  const speakLine = useCallback((text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 1;
    window.speechSynthesis.speak(utter);
  }, []);

  const startLiveTimer = useCallback(
    (sIdx: number, initialTurn: number, initialN: number) => {
      if (timerRef.current) clearInterval(timerRef.current);
      setRunning(true);

      let curTurn = initialTurn;
      let curN = initialN;
      const turns = SCENES[sIdx]!.turns;
      const firstTurn = turns[curTurn];
      if (firstTurn?.y && curN === 0) {
        speakLine(firstTurn.y);
      }

      timerRef.current = setInterval(() => {
        setTicks((t) => t + 1);
        setMouthLevel(0.35 + Math.random() * 0.65);

        const activeTurn = turns[curTurn];
        if (!activeTurn) return;
        const len = (activeTurn.y || activeTurn.said || "").split(" ").length;
        curN += 1;
        if (curN > len + (activeTurn.y ? 4 : 12)) {
          if (curTurn + 1 >= turns.length) {
            if (timerRef.current) clearInterval(timerRef.current);
            setRunning(false);
            setPhase("review");
            return;
          }
          curTurn += 1;
          curN = 0;
          setTurnIdx(curTurn);
          setStepCount(0);
          const nextTurn = turns[curTurn];
          if (nextTurn?.y) {
            speakLine(nextTurn.y);
          }
        } else {
          setStepCount(curN);
        }
      }, 200);
    },
    [speakLine],
  );

  const startConversation = useCallback(() => {
    stopAll();
    setMode("live");
    setPhase("live");
    setTurnIdx(0);
    setStepCount(0);
    setTicks(0);
    startLiveTimer(sceneIdx, 0, 0);
  }, [sceneIdx, startLiveTimer, stopAll]);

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
        if (timerRef.current) clearInterval(timerRef.current);
        if (typeof window !== "undefined" && "speechSynthesis" in window) {
          window.speechSynthesis.cancel();
        }
        setRunning(false);
      } else {
        startLiveTimer(sceneIdx, turnIdx, stepCount);
      }
    }
  };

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

  const live = mode === "live";
  const dark = live && (phase === "home" || phase === "live");
  const bg = dark ? "#3B0A1E" : "#FFEDF3";
  const fg = dark ? "#fff" : "#3B0A1E";
  const btnBg = dark ? "#FFD64A" : "#3B0A1E";
  const btnFg = dark ? "#3B0A1E" : "#fff";
  const trackBg = dark ? "#61203A" : "#FFCFE0";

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

  const shownTurns = currentScene.turns.slice(0, turnIdx + 1).map((t, i) => {
    const words = plain(t.y || t.said || "").split(" ");
    const last = i === turnIdx;
    return {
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

  const reviewItems = live
    ? currentScene.turns
        .filter((t) => t.said)
        .map((t) => ({
          words: formatReviewWords(t.said!),
          better: t.better!,
          why: t.why!,
        }))
    : [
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

  const mouthProps = isHome
    ? { open: 0.55, teeth: false, mic: true, bars: false }
    : isRecording
      ? { open: 0.55 + mouthLevel * 0.45, teeth: true, mic: false, bars: true }
      : yapprTalking && isLive
        ? {
            open: running ? mouthLevel : 0.6,
            teeth: true,
            mic: false,
            bars: false,
          }
        : { open: 0.6, teeth: false, mic: false, bars: true };

  const mouthLabel = isHome
    ? live
      ? "Start the conversation"
      : "Start recording"
    : isRecording
      ? "Stop recording"
      : running
        ? "Pause the conversation"
        : "Carry on with the conversation";

  const hint = isHome
    ? live
      ? "Tap to start the conversation"
      : "Tap to start recording"
    : isRecording
      ? "Tap to stop"
      : !running
        ? "Paused. Tap to carry on"
        : yapprTalking
          ? "Yappr is talking"
          : "Your turn, Yappr is listening";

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
        )}

        {isRecording && (
          <div className="flex min-h-[250px] flex-col items-center gap-5 pt-10 text-center">
            <p role="status" className="m-0 text-[20px] font-semibold">
              Recording, {clock}
            </p>
            <p
              className="m-0 max-w-[24em] font-medium text-balance"
              style={{ fontSize: "clamp(24px, 3vw, 36px)", lineHeight: 1.35 }}
            >
              {transcript || "Go ahead, Yappr is listening…"}
            </p>
            {micError && (
              <p className="m-0 max-w-[28em] text-[16px] font-semibold text-[#D4220E]">
                {micError}
              </p>
            )}
          </div>
        )}

        {isRecorded && (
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
                {PLAYBACK_BARS.map((bar, idx) => (
                  <span
                    key={idx}
                    className="bar w-[5px] rounded-[3px] bg-current"
                    style={{ height: bar.h, animationDelay: bar.d }}
                  />
                ))}
              </div>

              <span className="font-bold tabular-nums">{clock}</span>
            </div>

            {!transcript && !audioUrl && (
              <p className="m-0 text-[16px] text-[#3B0A1E]/75">
                We couldn&apos;t hear audio — review will show a sample analysis.
              </p>
            )}

            <div className="flex flex-wrap justify-center gap-3.5">
              <button
                type="button"
                className="cta inline-flex min-h-[56px] items-center justify-center gap-2.5 rounded-full border-0 px-7 text-[18px] font-bold"
                onClick={() => setPhase("review")}
                style={{ background: btnBg, color: btnFg }}
              >
                Review my recording
              </button>
              <button
                type="button"
                className="cta inline-flex min-h-[56px] items-center justify-center gap-2.5 rounded-full border-2 border-current bg-transparent px-7 text-[18px] font-bold"
                onClick={startRecording}
                style={{ color: fg }}
              >
                Record again
              </button>
            </div>
          </div>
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
          <div className="flex flex-1 flex-col justify-between gap-7 pt-7">
            <div className="mx-auto flex w-full max-w-[720px] flex-col gap-4">
              {shownTurns.map((t, idx) => (
                <div
                  key={idx}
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
                onClick={() => {
                  stopAll();
                  setPhase("review");
                }}
                style={{ background: btnBg, color: btnFg }}
              >
                End and review
              </button>
            </div>
          </div>
        )}

        {isReview && (
          <div className="flex flex-col gap-12 pt-6">
            <h1
              className="font-display m-0 leading-none font-black text-balance"
              style={{
                fontStretch: "100%",
                letterSpacing: "-0.015em",
                fontSize: "clamp(38px, 5.6vw, 68px)",
              }}
            >
              Here’s a better way to say it
            </h1>

            {reviewItems.map((r, idx) => (
              <div
                key={idx}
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
                        key={wIdx}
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
                onClick={live ? startConversation : startRecording}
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
                onClick={() => {
                  stopAll();
                  setPhase("home");
                }}
                style={{ color: fg }}
              >
                Back to practice
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
