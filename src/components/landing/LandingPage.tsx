"use client";

import { useAuth } from "@clerk/nextjs";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

const SCENES = [
  {
    name: "Caf\u00E9 abroad",
    role: "Yappr as the barista",
    ask: "Morning! What can I get you?",
    said: "*Um,* hi, I want, *like,* a coffee and, *uh,* that cake.",
    better: "Hi, could I have a coffee and a slice of that cake, please?",
  },
  {
    name: "Job interview",
    role: "Yappr as the interviewer",
    ask: "Tell me about a time you fixed a problem at work.",
    said: "*So,* *um,* our orders was late and I, *like,* made a list.",
    better:
      "Our orders were running late, so I made a list to keep track of them.",
  },
  {
    name: "Hotel check-in",
    role: "Yappr as the receptionist",
    ask: "Welcome! Do you have a reservation with us?",
    said: "Yeah, *um,* I have book a room, *like,* for, *uh,* two night.",
    better: "Yes, I\u2019ve booked a room for two nights.",
  },
  {
    name: "Small talk",
    role: "Yappr as a neighbour",
    ask: "Did you get up to anything nice this weekend?",
    said: "*Uh,* not much, I just, *um,* go to, *like,* the market.",
    better: "Not much, I just went to the market. How about you?",
  },
  {
    name: "Work meeting",
    role: "Yappr as your manager",
    ask: "Where are we with the launch?",
    said: "*So,* *uh,* I think we\u2019re, *like,* nearly ready.",
    better: "We\u2019re nearly ready to launch.",
  },
] as const;

const SCORES = [
  { name: "Fluency", v: [58, 84], w: [72, 132] },
  { name: "Grammar", v: [64, 91], w: [78, 138] },
  { name: "Clarity", v: [61, 88], w: [74, 136] },
  { name: "Filler words", v: [3, 0], w: [112, 72] },
] as const;

const WAVE_BARS = [
  { h: 10, d: "0.00s" },
  { h: 18, d: "-0.13s" },
  { h: 30, d: "-0.26s" },
  { h: 22, d: "-0.39s" },
  { h: 34, d: "-0.52s" },
  { h: 16, d: "-0.65s" },
  { h: 26, d: "-0.78s" },
  { h: 12, d: "-0.91s" },
  { h: 28, d: "-1.04s" },
  { h: 20, d: "-1.17s" },
  { h: 32, d: "-1.30s" },
  { h: 14, d: "-1.43s" },
  { h: 22, d: "-1.56s" },
  { h: 10, d: "-1.69s" },
];

const TOP_TEETH = [
  { w: 131, h: 188, t: "translate(789 261) rotate(1.2)" },
  { w: 131, h: 188, t: "translate(651 261) rotate(-1.4)" },
  { w: 111, h: 182, t: "translate(917 272) rotate(8.6)" },
  { w: 111, h: 182, t: "translate(523 272) rotate(-8.6)" },
  { w: 105, h: 175, t: "translate(1032 296) rotate(14.7)" },
  { w: 105, h: 175, t: "translate(408 296) rotate(-14.7)" },
  { w: 115, h: 169, t: "translate(1149 332) rotate(19.0)" },
  { w: 115, h: 169, t: "translate(291 332) rotate(-19.0)" },
  { w: 115, h: 162, t: "translate(1271 382) rotate(23.8)" },
  { w: 115, h: 162, t: "translate(169 382) rotate(-23.8)" },
  { w: 111, h: 156, t: "translate(1391 441) rotate(29.2)" },
  { w: 111, h: 156, t: "translate(49 441) rotate(-29.2)" },
];

const BOTTOM_TEETH = [
  { w: 85, h: 148, y: -88, t: "translate(766 399) rotate(-2.6)" },
  { w: 85, h: 148, y: -88, t: "translate(674 399) rotate(2.6)" },
  { w: 85, h: 144, y: -84, t: "translate(858 391) rotate(-7.8)" },
  { w: 85, h: 144, y: -84, t: "translate(582 391) rotate(7.8)" },
  { w: 91, h: 139, y: -79, t: "translate(953 373) rotate(-13.2)" },
  { w: 91, h: 139, y: -79, t: "translate(487 373) rotate(13.2)" },
  { w: 97, h: 135, y: -75, t: "translate(1054 344) rotate(-18.8)" },
  { w: 97, h: 135, y: -75, t: "translate(386 344) rotate(18.8)" },
  { w: 101, h: 130, y: -70, t: "translate(1160 304) rotate(-21.9)" },
  { w: 101, h: 130, y: -70, t: "translate(280 304) rotate(21.9)" },
  { w: 105, h: 126, y: -66, t: "translate(1270 255) rotate(-25.0)" },
  { w: 105, h: 126, y: -66, t: "translate(170 255) rotate(25.0)" },
  { w: 105, h: 122, y: -62, t: "translate(1382 200) rotate(-27.4)" },
  { w: 105, h: 122, y: -62, t: "translate(58 200) rotate(27.4)" },
];

function MicIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <rect x="9" y="2.5" width="6" height="12" rx="3" />
      <path d="M5 11.5a7 7 0 0 0 14 0M12 18.5v3" />
    </svg>
  );
}

type Word = {
  t: string;
  show: number;
  color: string;
  weight: number;
  strike: string;
};

/* ── Section sub-components ─────────────────────────────────────────── */

function HeroSection({ startHref }: { startHref: string }) {
  return (
    <section
      data-scene=""
      data-scene-hero=""
      className="relative z-0 px-6"
      style={{ paddingBottom: "calc(max(100vw, 1100px) * .2 + 24px)" }}
    >
      <div aria-hidden="true">
        <span
          className="filler wide-only font-display font-black"
          data-depth="0.3"
          data-origin="top"
          style={{
            position: "absolute",
            left: "4%",
            top: 452,
            fontSize: "clamp(80px, 11vw, 170px)",
            lineHeight: 0.8,
            color: "#FF8FB9",
            rotate: "-12deg",
          }}
        >
          um
        </span>
        <span
          className="filler wide-only font-display font-black"
          data-depth="0.28"
          data-origin="top"
          style={{
            position: "absolute",
            right: "3%",
            top: 440,
            fontSize: "clamp(80px, 8.4vw, 130px)",
            lineHeight: 0.8,
            color: "#FF8FB9",
            rotate: "9deg",
          }}
        >
          like
        </span>
        <span
          className="filler wide-only font-display font-black"
          data-depth="0.62"
          data-origin="top"
          style={{
            position: "absolute",
            left: "19%",
            top: 590,
            fontSize: "clamp(50px, 5vw, 80px)",
            lineHeight: 0.8,
            color: "#FF9DC2",
            rotate: "8deg",
          }}
        >
          uh
        </span>
        <span
          className="filler wide-only font-display font-black"
          data-depth="0.68"
          data-origin="top"
          style={{
            position: "absolute",
            right: "15%",
            top: 600,
            fontSize: "clamp(36px, 3.6vw, 58px)",
            lineHeight: 0.8,
            color: "#FF9DC2",
            rotate: "-6deg",
          }}
        >
          you know
        </span>
      </div>

      <nav
        aria-label="Main"
        className="relative z-[2] mx-auto flex min-h-[88px] max-w-[1280px] items-center justify-between gap-6"
      >
        <a
          href="#top"
          className="font-display text-[30px] font-black text-[#3B0A1E] no-underline"
          style={{ fontStretch: "120%" }}
        >
          Yappr
        </a>
        <div className="flex items-center gap-8 font-semibold">
          <a
            className="wide-only py-3 text-[#3B0A1E] no-underline hover:text-[#D4220E]"
            href="#talk"
          >
            Conversations
          </a>
          <a
            className="wide-only py-3 text-[#3B0A1E] no-underline hover:text-[#D4220E]"
            href="#feedback"
          >
            Feedback
          </a>
          <a
            className="wide-only py-3 text-[#3B0A1E] no-underline hover:text-[#D4220E]"
            href="#who"
          >
            Who it&apos;s for
          </a>
          <Link
            className="cta cta-dark inline-flex min-h-[48px] items-center rounded-full bg-[#3B0A1E] px-6 text-white no-underline"
            href={startHref}
          >
            Start talking
          </Link>
        </div>
      </nav>

      <div
        id="top"
        data-depth="0.34"
        data-origin="top"
        className="relative flex flex-col items-center text-center"
        style={{ paddingTop: "clamp(40px, 4vw, 56px)" }}
      >
        <h1
          className="font-display m-0 font-black whitespace-nowrap"
          style={{
            fontStretch: "100%",
            fontSize: "clamp(38px, 12.8vw, 156px)",
            lineHeight: 0.9,
            letterSpacing: "-0.02em",
          }}
        >
          <span className="say" style={{ animationDelay: "0.35s" }}>
            Say
          </span>{" "}
          <span className="say" style={{ animationDelay: "0.62s" }}>
            it
          </span>{" "}
          <span className="say" style={{ animationDelay: "0.84s" }}>
            badly
          </span>
          <br />
          <span className="say" style={{ animationDelay: "1.24s" }}>
            here
          </span>{" "}
          <span className="say" style={{ animationDelay: "1.56s" }}>
            first.
          </span>
        </h1>
        <p
          className="mt-7 mb-0 max-w-[33em] font-medium text-balance"
          style={{ fontSize: "clamp(18px, 1.5vw, 21px)", lineHeight: 1.5 }}
        >
          Yappr is an AI speaking coach. Pick a real-life situation, have the
          conversation out loud, and see how to say it better next time.
        </p>
        <Link
          className="cta cta-dark mt-7 inline-flex min-h-[60px] items-center gap-3 rounded-full bg-[#3B0A1E] px-8 text-[20px] font-bold text-white no-underline"
          href={startHref}
        >
          <MicIcon />
          Start talking
        </Link>
      </div>
    </section>
  );
}

function ConversationsSection({
  sceneIdx,
  currentScene,
  talking,
  words,
  onTalk,
}: {
  sceneIdx: number;
  currentScene: (typeof SCENES)[number];
  talking: boolean;
  words: Word[];
  onTalk: (idx: number, wait: number) => void;
}) {
  return (
    <section
      id="talk"
      className="relative z-[2] text-white"
      style={{ marginTop: "calc(max(100vw, 1100px) * -.2)" }}
    >
      {/* Top Mouth */}
      <div
        data-scene=""
        className="relative z-[1]"
        style={{
          width: "max(100vw, 1100px)",
          left: "50%",
          translate: "-50% 0",
          aspectRatio: "1440 / 520",
        }}
      >
        <svg
          viewBox="0 0 1440 520"
          aria-hidden="true"
          className="absolute inset-0 block h-full w-full overflow-visible"
        >
          <path
            d="M0,460C240,320 480,240 720,252C960,240 1200,320 1440,460V522H0Z"
            fill="#3B0A1E"
          />
          <g data-depth="0.16" data-clamp="90">
            <path
              d="M560,200H880C850,300 770,330 752,400A34,44 0 1 1 688,400C670,330 590,300 560,200Z"
              fill="#7A1736"
            />
          </g>
          <g data-depth="0.13" data-min="-110" data-max="0" fill="#fff">
            {TOP_TEETH.map((tooth, idx) => (
              <rect
                key={idx}
                x={-Math.round(tooth.w / 2)}
                y={-60}
                width={tooth.w}
                height={tooth.h}
                rx="26"
                transform={tooth.t}
              />
            ))}
          </g>
          <path
            d="M0,330C200,250 420,60 600,40C660,34 690,70 720,78C750,70 780,34 840,40C1020,60 1240,250 1440,330V470C1200,330 960,250 720,262C480,250 240,330 0,470Z"
            fill="#D4220E"
          />
          <path
            d="M300,232C400,160 500,112 596,100"
            fill="none"
            stroke="#F4664F"
            strokeWidth="16"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {/* Situations + Demo Chat */}
      <div className="relative -mt-[2px] bg-[#3B0A1E] px-6 pt-6 pb-4">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-start gap-x-[72px] gap-y-14">
          <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-7">
            <h2 className="m-0 max-w-[20em] text-[22px] leading-[1.4] font-semibold">
              Choose a situation. Yappr plays the other person and talks
              first.
            </h2>
            <div className="flex flex-col items-start gap-1">
              {SCENES.map((s, i) => {
                const on = i === sceneIdx;
                return (
                  <button
                    key={s.name}
                    type="button"
                    className="pick font-display min-h-[56px] border-0 bg-transparent p-0 text-left leading-none font-black whitespace-nowrap"
                    aria-pressed={on}
                    onClick={() => onTalk(i, 900)}
                    style={{
                      fontSize: "clamp(30px, 3.2vw, 44px)",
                      fontStretch: on ? "125%" : "72%",
                      color: on ? "#FFD64A" : "#FFB0CE",
                    }}
                  >
                    {s.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex min-h-[300px] min-w-0 flex-[1.5_1_420px] flex-col gap-5">
            <div className="flex max-w-[88%] flex-col gap-2 self-start">
              <span className="text-[16px] font-semibold text-[#FFB0CE]">
                {currentScene.role}
              </span>
              <p
                className="m-0 rounded-[32px_32px_32px_4px] bg-white px-7 py-6 font-medium text-[#3B0A1E]"
                style={{
                  fontSize: "clamp(20px, 2vw, 26px)",
                  lineHeight: 1.35,
                }}
              >
                {currentScene.ask}
              </p>
            </div>

            <div
              className={`${talking ? "talking" : "quiet"} flex max-w-[88%] flex-col items-end gap-2 self-end`}
            >
              <span className="text-[16px] font-semibold text-[#FFB0CE]">
                You
              </span>
              <div className="flex flex-col gap-4 rounded-[32px_32px_4px_32px] bg-[#FFD64A] px-7 py-6 text-[#3B0A1E]">
                <div
                  aria-hidden="true"
                  className="flex h-9 items-center gap-[5px]"
                >
                  {WAVE_BARS.map((bar, idx) => (
                    <span
                      key={idx}
                      className="bar w-[6px] rounded-[3px] bg-[#D4220E]"
                      style={{ height: bar.h, animationDelay: bar.d }}
                    />
                  ))}
                </div>
                <p
                  className="m-0 font-medium"
                  style={{
                    fontSize: "clamp(20px, 2vw, 26px)",
                    lineHeight: 1.35,
                  }}
                >
                  {words.map((w, idx) => (
                    <span
                      key={idx}
                      style={{
                        display: "inline-block",
                        marginRight: ".27em",
                        opacity: w.show,
                        color: w.color,
                        fontWeight: w.weight,
                      }}
                    >
                      {w.t}
                    </span>
                  ))}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Mouth */}
      <div
        data-scene=""
        className="relative -mt-[2px]"
        style={{
          width: "max(100vw, 1100px)",
          left: "50%",
          translate: "-50% 0",
          aspectRatio: "1440 / 640",
        }}
      >
        <svg
          viewBox="0 0 1440 640"
          aria-hidden="true"
          className="absolute inset-0 block h-full w-full overflow-visible"
        >
          <path
            d="M0,0H1440V180C1140,340 940,410 720,410C500,410 300,340 0,180Z"
            fill="#3B0A1E"
          />
          <g data-depth="-0.2" data-min="-20" data-max="60">
            <path
              d="M290,500C290,220 420,50 600,40C660,37 700,58 720,70C740,58 780,37 840,40C1020,50 1150,220 1150,500Z"
              fill="#FF7DAE"
            />
            <path
              d="M720,250V330"
              stroke="#E95C92"
              strokeWidth="12"
              strokeLinecap="round"
            />
          </g>
          <g data-depth="-0.1" data-min="0" data-max="90" fill="#fff">
            {BOTTOM_TEETH.map((tooth, idx) => (
              <rect
                key={idx}
                x={-Math.round(tooth.w / 2)}
                y={tooth.y}
                width={tooth.w}
                height={tooth.h}
                rx="26"
                transform={tooth.t}
              />
            ))}
          </g>
          <path
            d="M0,170C300,330 500,400 720,400C940,400 1140,330 1440,170V360C1140,560 940,610 720,610C500,610 300,560 0,360Z"
            fill="#D4220E"
          />
          <path
            d="M430,492C520,530 620,546 720,546"
            fill="none"
            stroke="#F4664F"
            strokeWidth="16"
            strokeLinecap="round"
          />
        </svg>
        <div className="absolute inset-x-0 top-[19%] flex justify-center">
          <button
            type="button"
            className="cta inline-flex min-h-[60px] items-center gap-3 rounded-full border-0 bg-[#3B0A1E] px-[30px] text-[20px] font-bold text-white"
            data-depth="-0.2"
            data-min="-20"
            data-max="60"
            onClick={() => onTalk(sceneIdx, 250)}
          >
            <MicIcon />
            Play the reply
          </button>
        </div>
      </div>
    </section>
  );
}

function FeedbackSection({
  words,
  currentScene,
  take,
  setTake,
  scoreBoxRef,
  flipRef,
  flippedRef,
}: {
  words: Word[];
  currentScene: (typeof SCENES)[number];
  take: 0 | 1;
  setTake: (v: 0 | 1) => void;
  scoreBoxRef: React.RefObject<HTMLDListElement | null>;
  flipRef: React.MutableRefObject<ReturnType<typeof setTimeout> | null>;
  flippedRef: React.MutableRefObject<boolean>;
}) {
  const third = take === 1;

  return (
    <section
      id="feedback"
      className="relative z-[1] bg-[#FFD64A] px-6 pb-[120px]"
      style={{
        marginTop: "calc(max(100vw, 1100px) * -.2)",
        paddingTop: "calc(max(100vw, 1100px) * .2 + 72px)",
      }}
    >
      <div className="mx-auto flex max-w-[1280px] flex-col gap-16">
        <h2
          className="font-display m-0 max-w-[14em] font-black text-balance"
          style={{
            fontStretch: "100%",
            fontSize: "clamp(34px, 5.4vw, 80px)",
            lineHeight: 0.98,
            letterSpacing: "-0.015em",
          }}
        >
          Read back what you said, then a better way to say it
        </h2>

        <div
          className="grid gap-x-[72px] gap-y-10"
          style={{
            gridTemplateColumns: "repeat(auto-fit, minmax(min(440px, 100%), 1fr))",
          }}
        >
          <div className="flex flex-col gap-3">
            <h3 className="m-0 text-[18px] font-semibold">You said</h3>
            <p
              className="m-0 font-medium"
              style={{ fontSize: "clamp(24px, 2.5vw, 36px)", lineHeight: 1.3 }}
            >
              {words.map((w, idx) => (
                <span
                  key={idx}
                  style={{
                    display: "inline-block",
                    marginRight: ".27em",
                    color: w.color,
                    textDecoration: w.strike,
                    textDecorationThickness: "3px",
                  }}
                >
                  {w.t}
                </span>
              ))}
            </p>
          </div>
          <div className="flex flex-col gap-3">
            <h3 className="m-0 text-[18px] font-semibold">Yappr suggests</h3>
            <p
              className="m-0 font-bold"
              style={{ fontSize: "clamp(24px, 2.5vw, 36px)", lineHeight: 1.3 }}
            >
              {currentScene.better}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-5">
            <p className="m-0 max-w-[32em] text-[20px] leading-[1.5]">
              Every conversation gets four scores. Run it again and watch
              them stretch. These are example scores.
            </p>
            <div
              role="group"
              aria-label="Example attempt"
              className="flex gap-1.5 rounded-full bg-[#3B0A1E] p-1.5"
            >
              <button
                type="button"
                aria-pressed={!third}
                onClick={() => {
                  flippedRef.current = true;
                  if (flipRef.current) clearTimeout(flipRef.current);
                  setTake(0);
                }}
                className="min-h-[48px] rounded-full border-0 px-[22px] font-bold"
                style={{
                  background: third ? "transparent" : "#FFD64A",
                  color: third ? "#fff" : "#3B0A1E",
                }}
              >
                First try
              </button>
              <button
                type="button"
                aria-pressed={third}
                onClick={() => {
                  flippedRef.current = true;
                  if (flipRef.current) clearTimeout(flipRef.current);
                  setTake(1);
                }}
                className="min-h-[48px] rounded-full border-0 px-[22px] font-bold"
                style={{
                  background: third ? "#FFD64A" : "transparent",
                  color: third ? "#3B0A1E" : "#fff",
                }}
              >
                Third try
              </button>
            </div>
          </div>

          <dl ref={scoreBoxRef} className="m-0 flex flex-col">
            {SCORES.map((r) => (
              <div
                key={r.name}
                className="flex items-center justify-between gap-3"
                style={{ minHeight: "clamp(60px, 9.4vw, 136px)" }}
              >
                <dt
                  className="score font-display leading-none font-black whitespace-nowrap"
                  style={{
                    fontSize: "clamp(34px, 8.6vw, 124px)",
                    letterSpacing: "-0.02em",
                    fontStretch: `${r.w[take]}%`,
                  }}
                >
                  {r.name}
                </dt>
                <dd
                  className="font-display m-0 leading-none font-black text-[#D4220E] tabular-nums"
                  style={{
                    fontStretch: "85%",
                    fontSize: "clamp(28px, 4.4vw, 64px)",
                  }}
                >
                  {r.v[take]}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}

function WhoLeftColumn() {
  return (
    <div className="flex flex-col gap-[88px]">
      <h2
        className="font-display m-0 font-black text-balance"
        style={{
          fontStretch: "100%",
          fontSize: "clamp(34px, 4.8vw, 70px)",
          lineHeight: 0.98,
          letterSpacing: "-0.015em",
        }}
      >
        For the talks you&apos;d rather not wing
      </h2>

      <article className="flex flex-col gap-5">
        <svg
          viewBox="0 0 600 480"
          role="img"
          aria-label="A caf&#xe9; with a striped awning and a cup on a table outside"
          data-scene=""
          className="block h-auto w-full"
        >
          <defs>
            <clipPath id="b1">
              <path d="M56,0H544A56,56 0 0 1 600,56V344A56,56 0 0 1 544,400H190L96,478V400H56A56,56 0 0 1 0,344V56A56,56 0 0 1 56,0Z" />
            </clipPath>
          </defs>
          <g clipPath="url(#b1)">
            <rect x="-20" y="-60" width="640" height="600" fill="#A5DAF2" />
            <g data-depth="0.10" data-clamp="60">
              <circle cx="150" cy="120" r="62" fill="#FFD64A" />
            </g>
            <g data-depth="0.05" data-clamp="40">
              <path
                d="M-20,300V190h70v-40l36,-40l36,40v60h60v-30h90v40h70v-70h80v90h220V560H-20Z"
                fill="#FFB0CE"
              />
              <g fill="#3B0A1E" opacity=".35">
                <rect x="78" y="168" width="16" height="26" rx="8" />
                <rect x="206" y="206" width="16" height="22" />
                <rect x="20" y="214" width="14" height="22" />
              </g>
            </g>
            <rect x="262" y="150" width="284" height="330" fill="#3B0A1E" />
            <rect x="286" y="226" width="130" height="112" fill="#FFD64A" />
            <rect x="444" y="226" width="78" height="200" fill="#D4220E" />
            <circle cx="458" cy="318" r="5" fill="#FFD64A" />
            <path d="M250,196h44v46a22,22 0 0 1 -44,0z" fill="#D4220E" />
            <path d="M294,196h44v46a22,22 0 0 1 -44,0z" fill="#fff" />
            <path d="M338,196h44v46a22,22 0 0 1 -44,0z" fill="#D4220E" />
            <path d="M382,196h44v46a22,22 0 0 1 -44,0z" fill="#fff" />
            <path d="M426,196h44v46a22,22 0 0 1 -44,0z" fill="#D4220E" />
            <path d="M470,196h44v46a22,22 0 0 1 -44,0z" fill="#fff" />
            <path d="M514,196h44v46a22,22 0 0 1 -44,0z" fill="#D4220E" />
            <rect x="-20" y="372" width="640" height="130" fill="#fff" />
            <g data-depth="-0.10" data-clamp="46">
              <ellipse cx="150" cy="340" rx="120" ry="20" fill="#D4220E" />
              <rect x="143" y="345" width="14" height="220" fill="#D4220E" />
              <path d="M112,274h66v30a30,30 0 0 1 -66,0z" fill="#fff" />
              <path
                d="M178,282h10a12,12 0 0 1 0,24h-12"
                fill="none"
                stroke="#fff"
                strokeWidth="7"
              />
              <path
                d="M132,258c-10,-14 10,-20 0,-36M156,258c-10,-14 10,-20 0,-36"
                fill="none"
                stroke="#fff"
                strokeWidth="6"
                strokeLinecap="round"
              />
            </g>
          </g>
        </svg>
        <h3
          className="font-display m-0 leading-[1.05] font-black"
          style={{ fontStretch: "100%", fontSize: "clamp(28px, 3vw, 40px)" }}
        >
          Travellers
        </h3>
        <p className="m-0 max-w-[30em] text-[20px] leading-[1.5] text-pretty">
          Order the coffee and check into the hotel before you&apos;ve even
          packed.
        </p>
      </article>

      <article className="flex flex-col gap-5">
        <svg
          viewBox="0 0 600 480"
          role="img"
          aria-label="Two chairs facing each other across a desk by a city window"
          data-scene=""
          className="block h-auto w-full"
        >
          <defs>
            <clipPath id="b3">
              <path d="M56,0H544A56,56 0 0 1 600,56V344A56,56 0 0 1 544,400H190L96,478V400H56A56,56 0 0 1 0,344V56A56,56 0 0 1 56,0Z" />
            </clipPath>
          </defs>
          <g clipPath="url(#b3)">
            <rect x="-20" y="-60" width="640" height="620" fill="#FFB0CE" />
            <rect x="158" y="46" width="284" height="206" fill="#A5DAF2" />
            <svg
              x="158"
              y="46"
              width="284"
              height="206"
              viewBox="158 46 284 206"
              overflow="hidden"
            >
              <g data-depth="0.12" data-clamp="50">
                <circle cx="220" cy="96" r="26" fill="#fff" />
              </g>
              <g data-depth="0.06" data-clamp="40">
                <rect x="150" y="150" width="60" height="300" fill="#FFB0CE" />
                <rect x="206" y="110" width="50" height="300" fill="#D4220E" />
                <rect x="262" y="170" width="70" height="300" fill="#FFB0CE" />
                <rect x="330" y="90" width="56" height="300" fill="#3B0A1E" />
                <rect x="392" y="140" width="70" height="300" fill="#D4220E" />
              </g>
            </svg>
            <path
              d="M158,46h284v206h-284zM300,46v206"
              fill="none"
              stroke="#fff"
              strokeWidth="12"
            />
            <rect x="-20" y="356" width="640" height="200" fill="#D4220E" />
            <g data-depth="-0.06" data-clamp="26">
              <g fill="#3B0A1E">
                <path d="M58,190a26,26 0 0 1 52,0v104h74a14,14 0 0 1 14,14v12h-140z" />
                <rect x="74" y="318" width="12" height="90" />
                <rect x="172" y="318" width="12" height="90" />
                <path d="M542,190a26,26 0 0 0 -52,0v104h-74a14,14 0 0 0 -14,14v12h140z" />
                <rect x="514" y="318" width="12" height="90" />
                <rect x="416" y="318" width="12" height="90" />
              </g>
              <rect x="212" y="268" width="176" height="16" rx="8" fill="#fff" />
              <rect x="292" y="284" width="16" height="124" fill="#fff" />
              <path d="M262,236h24v32h-24z" fill="#FFD64A" />
              <path d="M316,262h48l-6,-8h-36z" fill="#3B0A1E" />
            </g>
          </g>
        </svg>
        <h3
          className="font-display m-0 leading-[1.05] font-black"
          style={{ fontStretch: "100%", fontSize: "clamp(28px, 3vw, 40px)" }}
        >
          Job seekers
        </h3>
        <p className="m-0 max-w-[30em] text-[20px] leading-[1.5] text-pretty">
          Rehearse the interview out loud, so the real one isn&apos;t your
          first run.
        </p>
      </article>
    </div>
  );
}

function WhoRightColumn() {
  return (
    <div className="stagger mt-[72px] flex flex-col gap-[88px]">
      <article className="flex flex-col gap-5">
        <svg
          viewBox="0 0 600 480"
          role="img"
          aria-label="Two birds chatting on a wire"
          data-scene=""
          className="block h-auto w-full"
        >
          <defs>
            <clipPath id="b2">
              <path d="M56,0H544A56,56 0 0 1 600,56V344A56,56 0 0 1 544,400H504V478L410,400H56A56,56 0 0 1 0,344V56A56,56 0 0 1 56,0Z" />
            </clipPath>
          </defs>
          <g clipPath="url(#b2)">
            <rect x="-20" y="-60" width="640" height="620" fill="#FFD64A" />
            <g data-depth="0.12" data-clamp="60">
              <circle cx="330" cy="200" r="120" fill="#FFB0CE" />
            </g>
            <g data-depth="0.05" data-clamp="40">
              <path
                d="M-20,330C80,250 180,260 290,320C380,250 500,240 620,310V600H-20Z"
                fill="#D4220E"
              />
            </g>
            <path
              d="M-20,390C120,340 260,360 380,390C460,370 540,360 620,380V600H-20Z"
              fill="#3B0A1E"
            />
            <g data-depth="-0.07" data-clamp="34">
              <path
                d="M-20,232C160,268 440,268 620,232"
                fill="none"
                stroke="#3B0A1E"
                strokeWidth="5"
              />
              <g transform="translate(196 216) scale(1 1)">
                <path
                  d="M-70,8L-34,-30C-30,-74 34,-86 52,-46C64,-10 30,20 -8,20C-30,20 -44,12 -70,8Z"
                  fill="#fff"
                />
                <path d="M50,-50L82,-38L50,-28Z" fill="#3B0A1E" />
                <circle cx="30" cy="-46" r="6" fill="#3B0A1E" />
                <path
                  d="M-30,-16C-10,-30 14,-22 18,-4C2,8 -20,6 -30,-16Z"
                  fill="#A5DAF2"
                />
                <path
                  d="M-6,18v18M10,18v18"
                  stroke="#3B0A1E"
                  strokeWidth="5"
                />
              </g>
              <g transform="translate(404 216) scale(-1 1)">
                <path
                  d="M-70,8L-34,-30C-30,-74 34,-86 52,-46C64,-10 30,20 -8,20C-30,20 -44,12 -70,8Z"
                  fill="#A5DAF2"
                />
                <path d="M50,-50L82,-38L50,-28Z" fill="#3B0A1E" />
                <circle cx="30" cy="-46" r="6" fill="#3B0A1E" />
                <path
                  d="M-30,-16C-10,-30 14,-22 18,-4C2,8 -20,6 -30,-16Z"
                  fill="#fff"
                />
                <path
                  d="M-6,18v18M10,18v18"
                  stroke="#3B0A1E"
                  strokeWidth="5"
                />
              </g>
              <path
                d="M236,70h70a20,20 0 0 1 20,20v16a20,20 0 0 1 -20,20h-34l-22,22v-22h-14a20,20 0 0 1 -20,-20v-16a20,20 0 0 1 20,-20z"
                fill="#3B0A1E"
              />
              <g fill="#fff">
                <circle cx="250" cy="98" r="6" />
                <circle cx="271" cy="98" r="6" />
                <circle cx="292" cy="98" r="6" />
              </g>
            </g>
          </g>
        </svg>
        <h3
          className="font-display m-0 leading-[1.05] font-black"
          style={{ fontStretch: "100%", fontSize: "clamp(28px, 3vw, 40px)" }}
        >
          Language learners
        </h3>
        <p className="m-0 max-w-[30em] text-[20px] leading-[1.5] text-pretty">
          You know the words already. Practise getting them out at talking
          speed.
        </p>
      </article>

      <article className="flex flex-col gap-5">
        <svg
          viewBox="0 0 600 480"
          role="img"
          aria-label="A meeting table with chairs under three lamps"
          data-scene=""
          className="block h-auto w-full"
        >
          <defs>
            <clipPath id="b4">
              <path d="M56,0H544A56,56 0 0 1 600,56V344A56,56 0 0 1 544,400H504V478L410,400H56A56,56 0 0 1 0,344V56A56,56 0 0 1 56,0Z" />
            </clipPath>
          </defs>
          <g clipPath="url(#b4)">
            <rect x="-20" y="-60" width="640" height="620" fill="#A5DAF2" />
            <g data-depth="0.07" data-clamp="40">
              <rect
                x="168"
                y="92"
                width="264"
                height="150"
                rx="10"
                fill="#fff"
              />
              <path
                d="M196,212L250,166L300,186L396,122"
                fill="none"
                stroke="#D4220E"
                strokeWidth="10"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
            <g data-depth="0.14" data-clamp="50">
              <path d="M110,-120V54" stroke="#3B0A1E" strokeWidth="5" />
              <path d="M66,96a44,44 0 0 1 88,0z" fill="#FFD64A" />
              <path d="M490,-120V54" stroke="#3B0A1E" strokeWidth="5" />
              <path d="M446,96a44,44 0 0 1 88,0z" fill="#FFD64A" />
              <path d="M300,-120V14" stroke="#3B0A1E" strokeWidth="5" />
              <path d="M256,56a44,44 0 0 1 88,0z" fill="#FFD64A" />
            </g>
            <g fill="#FFB0CE">
              <path d="M86,330V262a26,26 0 0 1 26,-26h20a26,26 0 0 1 26,26v68zM264,330V262a26,26 0 0 1 26,-26h20a26,26 0 0 1 26,26v68zM442,330V262a26,26 0 0 1 26,-26h20a26,26 0 0 1 26,26v68z" />
            </g>
            <path
              d="M60,300H540L620,400V560H-20V400Z"
              fill="#D4220E"
            />
            <path d="M180,322h74l-8,28h-76z" fill="#fff" />
            <path d="M360,322h60l10,28h-62z" fill="#FFD64A" />
            <ellipse cx="300" cy="334" rx="18" ry="8" fill="#fff" />
            <g data-depth="-0.09" data-clamp="36">
              <path
                d="M76,470V366a30,30 0 0 1 30,-30h28a30,30 0 0 1 30,30v104z"
                fill="#3B0A1E"
              />
              <path
                d="M256,470V366a30,30 0 0 1 30,-30h28a30,30 0 0 1 30,30v104z"
                fill="#3B0A1E"
              />
              <path
                d="M436,470V366a30,30 0 0 1 30,-30h28a30,30 0 0 1 30,30v104z"
                fill="#3B0A1E"
              />
            </g>
          </g>
        </svg>
        <h3
          className="font-display m-0 leading-[1.05] font-black"
          style={{ fontStretch: "100%", fontSize: "clamp(28px, 3vw, 40px)" }}
        >
          Professionals
        </h3>
        <p className="m-0 max-w-[30em] text-[20px] leading-[1.5] text-pretty">
          Make your point in the meeting without burying it in &ldquo;sort of&rdquo;
          and &ldquo;kind of&rdquo;.
        </p>
      </article>
    </div>
  );
}

function WhoItsForSection() {
  return (
    <section
      id="who"
      className="relative bg-[#FFEDF3] px-6 pt-[120px] pb-[140px]"
    >
      <div
        className="mx-auto grid max-w-[1200px] items-start gap-x-24 gap-y-[88px]"
        style={{
          gridTemplateColumns: "repeat(auto-fit, minmax(min(420px, 100%), 1fr))",
        }}
      >
        <WhoLeftColumn />
        <WhoRightColumn />
      </div>
    </section>
  );
}

function PricingSection() {
  return (
    <section className="bg-[#3B0A1E] px-6 py-20 text-white">
      <div className="mx-auto max-w-[720px] text-center">
        <h2
          className="font-display mb-4 font-black"
          style={{
            fontStretch: "110%",
            fontSize: "clamp(28px, 5vw, 48px)",
            lineHeight: 1.1,
          }}
        >
          How Yappr makes money
        </h2>
        <div className="mx-auto flex max-w-lg flex-col items-center gap-4 sm:flex-row sm:gap-6">
          <div className="flex-1 rounded-xl bg-white/10 p-5">
            <p
              className="font-display mb-1 text-[32px] font-black"
              style={{ fontStretch: "120%", color: "#FFD64A" }}
            >
              Free
            </p>
            <p className="text-[16px]">5 min trial</p>
            <p className="text-[14px] text-white/60">Get your first score</p>
          </div>
          <span
            className="text-[28px]"
            style={{ color: "#FFB0CE" }}
            aria-hidden
          >
            &rarr;
          </span>
          <div className="flex-1 rounded-xl bg-white/10 p-5 ring-2 ring-[#D4220E]/50">
            <p
              className="font-display mb-1 text-[32px] font-black"
              style={{ fontStretch: "120%", color: "#FFD64A" }}
            >
              &#8377;100
            </p>
            <p className="text-[16px]">Week Pass &middot; 40 min</p>
            <p className="text-[14px] text-white/60">
              One-time, no subscription
            </p>
          </div>
        </div>
        <p className="mt-6 text-[16px] text-white/60">
          Try free for 5 minutes &rarr; get your score &rarr; keep going with a
          &#8377;100 Week Pass (40 min). Nothing auto-renews.
        </p>
      </div>
    </section>
  );
}

function ClosingCtaSection({ startHref }: { startHref: string }) {
  return (
    <section
      id="start"
      data-scene=""
      className="relative overflow-hidden bg-[#D4220E] px-6 pt-32 text-white"
    >
      <div className="relative z-[2] mx-auto flex max-w-[1280px] flex-col items-center gap-7 text-center">
        <h2
          className="font-display m-0 font-black text-balance"
          style={{
            fontStretch: "100%",
            fontSize: "clamp(38px, 8.4vw, 132px)",
            lineHeight: 0.92,
            letterSpacing: "-0.02em",
          }}
        >
          Your turn to talk
        </h2>
        <p className="m-0 max-w-[30em] text-[21px] leading-[1.5] font-medium text-balance">
          No tutor and no audience. Pick a conversation, get it wrong, and
          try it again.
        </p>
        <Link
          className="cta cta-light inline-flex min-h-[64px] items-center gap-3 rounded-full bg-[#FFD64A] px-9 text-[21px] font-bold text-[#3B0A1E] no-underline"
          href={startHref}
        >
          <MicIcon />
          Start talking
        </Link>
      </div>

      <div
        aria-hidden="true"
        className="relative -mx-6 mt-6"
        style={{ height: "clamp(170px, 25vw, 360px)" }}
      >
        <span
          data-depth="0.5"
          data-clamp="220"
          data-settle="1"
          className="font-display absolute bottom-[1vw] left-[2%] text-[15vw] leading-[0.74] font-black text-[#3B0A1E]"
          style={{ rotate: "-9deg" }}
        >
          um
        </span>
        <span
          data-depth="0.8"
          data-clamp="220"
          data-settle="1"
          className="font-display absolute bottom-[1.5vw] left-[25%] text-[13vw] leading-[0.74] font-black text-[#FFB0CE]"
          style={{ rotate: "7deg" }}
        >
          like
        </span>
        <span
          data-depth="0.4"
          data-clamp="220"
          data-settle="1"
          className="font-display absolute bottom-[1vw] left-[50%] text-[12vw] leading-[0.74] font-black text-[#FFD64A]"
          style={{ rotate: "-14deg" }}
        >
          uh
        </span>
        <span
          data-depth="0.95"
          data-clamp="220"
          data-settle="1"
          className="font-display absolute bottom-[1vw] left-[67%] text-[11vw] leading-[0.74] font-black text-[#3B0A1E]"
          style={{ rotate: "11deg" }}
        >
          er
        </span>
        <span
          data-depth="0.6"
          data-clamp="220"
          data-settle="1"
          className="font-display absolute right-[2%] bottom-[1.5vw] text-[14vw] leading-[0.74] font-black text-[#FFB0CE]"
          style={{ rotate: "-7deg" }}
        >
          so
        </span>
        <span
          data-depth="1.1"
          data-clamp="220"
          data-settle="1"
          className="font-display absolute bottom-[14vw] left-[36%] text-[5vw] leading-[0.74] font-black text-[#A5DAF2]"
          style={{ rotate: "-5deg" }}
        >
          basically
        </span>
      </div>
    </section>
  );
}

/* ── Main component ─────────────────────────────────────────────────── */

export function LandingPage() {
  const { isSignedIn } = useAuth();
  const startHref = isSignedIn ? "/practice" : "/sign-up";

  const [sceneIdx, setSceneIdx] = useState(0);
  const [heard, setHeard] = useState(99);
  const [talking, setTalking] = useState(false);
  const [take, setTake] = useState<0 | 1>(1);

  const rootRef = useRef<HTMLDivElement>(null);
  const scoreBoxRef = useRef<HTMLDListElement>(null);
  const waitRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const flipRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flippedRef = useRef(false);
  const armedRef = useRef(false);

  const talk = useCallback((idx: number, wait: number) => {
    if (waitRef.current) clearTimeout(waitRef.current);
    if (timerRef.current) clearInterval(timerRef.current);
    const total = SCENES[idx]!.said.split(" ").length;
    setSceneIdx(idx);
    setHeard(0);
    setTalking(false);

    waitRef.current = setTimeout(() => {
      setTalking(true);
      let n = 0;
      timerRef.current = setInterval(() => {
        n += 1;
        setHeard(n);
        if (n >= total) {
          if (timerRef.current) clearInterval(timerRef.current);
          setTalking(false);
        }
      }, 240);
    }, wait);
  }, []);

  useEffect(() => {
    const calm =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (calm) return;

    let mx = 0;
    let my = 0;
    let raf = 0;
    const now = new Map<HTMLElement, { x: number; y: number }>();

    const move = () => {
      const el = rootRef.current;
      if (!el) return false;
      const vh = window.innerHeight;
      const still = vh > 2000;
      const boxes = new Map<Element, DOMRect>();
      let busy = false;

      if (!still && !flippedRef.current && scoreBoxRef.current) {
        const t = scoreBoxRef.current.getBoundingClientRect().top;
        if (t > vh) {
          armedRef.current = true;
          setTake((prev) => (prev !== 0 ? 0 : prev));
        }
        if (armedRef.current && t < vh * 0.55) {
          flippedRef.current = true;
          flipRef.current = setTimeout(() => setTake(1), 350);
        }
      }

      el.querySelectorAll<HTMLElement>("[data-depth]").forEach((n) => {
        const scene = n.parentElement?.closest("[data-scene]");
        if (!scene) return;
        let r = boxes.get(scene);
        if (!r) {
          r = scene.getBoundingClientRect();
          boxes.set(scene, r);
        }
        const d = parseFloat(n.dataset.depth ?? "0");
        let y = 0;
        let x = 0;
        if (!still) {
          if (n.dataset.origin === "top") {
            y = Math.max(0, -r.top) * d;
            if (n.classList.contains("filler")) {
              x = -mx * d * 70;
              y -= my * d * 50;
            }
          } else if (n.dataset.settle) {
            y = -Math.max(0, r.bottom - vh) * d;
          } else {
            y = (vh / 2 - (r.top + r.height / 2)) * d;
          }
          const c = parseFloat(n.dataset.clamp || "NaN");
          const lo =
            n.dataset.min !== undefined
              ? parseFloat(n.dataset.min)
              : c
                ? -c
                : -1e5;
          const hi =
            n.dataset.max !== undefined
              ? parseFloat(n.dataset.max)
              : c
                ? c
                : 1e5;
          y = Math.min(hi, Math.max(lo, y));
        }
        const p = now.get(n) || { x, y };
        p.x += (x - p.x) * 0.22;
        p.y += (y - p.y) * 0.22;
        if (Math.abs(x - p.x) < 0.2 && Math.abs(y - p.y) < 0.2) {
          p.x = x;
          p.y = y;
        } else {
          busy = true;
        }
        now.set(n, p);
        const v = p.x || p.y ? `${p.x.toFixed(1)}px ${p.y.toFixed(1)}px` : "";
        if (n.style.translate !== v) n.style.translate = v;
      });

      return busy;
    };

    const tick = () => {
      raf = 0;
      if (move()) kick();
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const onMouse = (e: PointerEvent) => {
      mx = e.clientX / window.innerWidth - 0.5;
      my = e.clientY / window.innerHeight - 0.5;
      kick();
    };

    window.addEventListener("scroll", kick, { passive: true, capture: true });
    window.addEventListener("resize", kick);
    window.addEventListener("pointermove", onMouse, { passive: true });
    kick();

    return () => {
      if (waitRef.current) clearTimeout(waitRef.current);
      if (timerRef.current) clearInterval(timerRef.current);
      if (flipRef.current) clearTimeout(flipRef.current);
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("scroll", kick, { capture: true });
      window.removeEventListener("resize", kick);
      window.removeEventListener("pointermove", onMouse);
    };
  }, []);

  const currentScene = SCENES[sceneIdx]!;
  const words: Word[] = currentScene.said.split(" ").map((t, i) => {
    const um = t.startsWith("*") && t.endsWith("*");
    return {
      t: um ? t.slice(1, -1) : t,
      show: i < heard ? 1 : 0,
      color: um ? "#C01C0A" : "#3B0A1E",
      weight: um ? 700 : 500,
      strike: um ? "line-through" : "none",
    };
  });

  return (
    <div
      ref={rootRef}
      className="yappr-focus-dark relative overflow-x-clip bg-[#FFB0CE] text-[18px] text-[#3B0A1E]"
    >
      <HeroSection startHref={startHref} />

      <ConversationsSection
        sceneIdx={sceneIdx}
        currentScene={currentScene}
        talking={talking}
        words={words}
        onTalk={talk}
      />

      <FeedbackSection
        words={words}
        currentScene={currentScene}
        take={take}
        setTake={setTake}
        scoreBoxRef={scoreBoxRef}
        flipRef={flipRef}
        flippedRef={flippedRef}
      />

      <WhoItsForSection />

      <PricingSection />

      <ClosingCtaSection startHref={startHref} />

      <footer className="bg-[#3B0A1E] px-6 py-8 text-white">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4">
          <span
            className="font-display text-[24px] font-black"
            style={{ fontStretch: "120%" }}
          >
            Yappr
          </span>
          <span className="text-[16px]">
            The AI speaking coach for real-life conversations
          </span>
        </div>
      </footer>
    </div>
  );
}
