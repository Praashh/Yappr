"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  LiveKitRoom,
  RoomAudioRenderer,
  useConnectionState,
  useDataChannel,
  useRoomContext,
} from "@livekit/components-react";
import { ConnectionState } from "livekit-client";
import { api } from "~/trpc/react";
import { captureClientEvent } from "~/lib/posthog-client";
import { Paywall } from "~/components/Paywall";
import type { PaywallReason } from "~/components/Paywall";
import { TRANSLATOR_RATE } from "~/lib/plans";
import {
  ALL_UI_LANGUAGE_CODES,
  LANGUAGES_UI,
  buildLips,
  getLanguageUI,
  sayDuration,
  useLanguageFonts,
} from "~/lib/language-ui";
import { MobileNav } from "~/components/ui/MobileNav";

interface Caption {
  id: string;
  speaker: "me" | "them";
  original: string;
  originalLang: string;
  translation: string;
  translationLang: string;
  final: boolean;
}

const STORAGE_KEY = "yappr_translate_pair";

/* ── Active LiveKit translation session ───────────────────────── */

function TranslateRoom({
  maxSeconds,
  myLanguage,
  theirLanguage,
  onEnd,
}: {
  maxSeconds: number;
  myLanguage: string;
  theirLanguage: string;
  onEnd: () => void;
}) {
  const room = useRoomContext();
  const connectionState = useConnectionState();

  const [countdown, setCountdown] = useState(maxSeconds);
  const [captions, setCaptions] = useState<Caption[]>([]);
  const [activeSide, setActiveSide] = useState<"me" | "them" | null>(null);
  const [speakingSide, setSpeakingSide] = useState<"me" | "them" | null>(null);
  const [turned, setTurned] = useState(true);
  const [agentJoined, setAgentJoined] = useState(false);
  const [agentError, setAgentError] = useState(false);
  const [showPaywall, setShowPaywall] = useState(false);
  const [mouthPulse, setMouthPulse] = useState(0.5);

  const speakTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useLanguageFonts([myLanguage, theirLanguage]);

  // Agent join timeout
  useEffect(() => {
    if (connectionState !== ConnectionState.Connected) return;
    const timeout = setTimeout(() => {
      if (!agentJoined) setAgentError(true);
    }, 10000);
    return () => clearTimeout(timeout);
  }, [connectionState, agentJoined]);

  // Countdown
  useEffect(() => {
    if (connectionState !== ConnectionState.Connected || !agentJoined) return;
    const interval = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          setActiveSide(null);
          setSpeakingSide(null);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [connectionState, agentJoined]);

  // Mouth animation pulse while listening or playing translation
  useEffect(() => {
    if (!activeSide && !speakingSide) return;
    const id = setInterval(() => {
      setMouthPulse(0.25 + Math.random() * 0.75);
    }, 180);
    return () => clearInterval(id);
  }, [activeSide, speakingSide]);

  // Data channel for captions
  const onDataReceived = useCallback(
    (msg: { payload: Uint8Array; topic?: string }) => {
      try {
        const text = new TextDecoder().decode(msg.payload);
        const data = JSON.parse(text) as Caption & { type?: string };

        if (data.type === "agent_joined" || data.original) {
          setAgentJoined(true);
        }

        if (data.id && data.original !== undefined) {
          setCaptions((prev) => {
            const idx = prev.findIndex((c) => c.id === data.id);
            if (idx >= 0) {
              const updated = [...prev];
              updated[idx] = data;
              return updated;
            }
            return [...prev, data];
          });

          if (data.final) {
            const listener: "me" | "them" =
              data.speaker === "me" ? "them" : "me";
            setActiveSide(null);
            setSpeakingSide(listener);
            if (speakTimeoutRef.current) clearTimeout(speakTimeoutRef.current);
            speakTimeoutRef.current = setTimeout(() => {
              setSpeakingSide(null);
            }, 2400);
          }
        }
      } catch {
        // ignore malformed payloads
      }
    },
    [],
  );

  useDataChannel(onDataReceived);

  useEffect(() => {
    return () => {
      if (speakTimeoutRef.current) clearTimeout(speakTimeoutRef.current);
    };
  }, []);

  const sendDirection = useCallback(
    async (speaker: "auto" | "me" | "them") => {
      try {
        const payload = new TextEncoder().encode(
          JSON.stringify({ type: "direction", speaker }),
        );
        await room.localParticipant.publishData(payload, { reliable: true });
      } catch {
        // ignore if room is disconnecting
      }
    },
    [room],
  );

  function handleTap(who: "me" | "them") {
    if (countdown <= 0 || speakingSide) return;
    if (activeSide === who) {
      setActiveSide(null);
      void sendDirection("auto");
    } else {
      setActiveSide(who);
      void sendDirection(who);
    }
  }

  if (agentError) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#3B0A1E] px-6 text-center text-white">
        <p className="font-display mb-2 text-2xl font-black text-[#FFD64A]">
          Translator couldn&apos;t connect
        </p>
        <p className="mb-6 max-w-md text-[#FFB0CE]">
          The translator agent didn&apos;t respond. No minutes were charged.
        </p>
        <button
          type="button"
          onClick={onEnd}
          className="cta min-h-[56px] rounded-full border-0 bg-[#FFD64A] px-8 text-lg font-bold text-[#3B0A1E]"
        >
          Go back
        </button>
      </div>
    );
  }

  const over = countdown <= 0;
  const latest = captions.length > 0 ? captions[captions.length - 1] : null;
  const previous = captions.length > 1 ? captions[captions.length - 2] : null;

  function buildSide(who: "me" | "them") {
    const langId = who === "me" ? myLanguage : theirLanguage;
    const L = getLanguageUI(langId);
    const mine = who === "me";
    const talking = !over && activeSide === who;
    const hearing = !over && speakingSide === who;

    let text = L.hi;
    let prev = "";

    if (latest) {
      if (latest.speaker === who) {
        text = latest.original || L.hi;
      } else {
        text = latest.translation || L.hi;
      }
      if (previous) {
        prev =
          previous.speaker === who ? previous.original : previous.translation;
      }
    }

    const open = talking
      ? 0.55 + mouthPulse * 0.4
      : hearing
        ? mouthPulse * 0.8
        : 0.5;
    const m = buildLips(open, 8);

    const statusHint = over
      ? L.tap
      : talking
        ? L.listen
        : hearing
          ? L.play
          : connectionState !== ConnectionState.Connected
            ? "Connecting..."
            : !agentJoined
              ? "Waking up..."
              : L.tap;

    return {
      key: who,
      id: L.id,
      font: L.font,
      dir: L.dir,
      label: mine ? "Your side" : "Their side",
      bg: mine ? "#FFD64A" : "#A5DAF2",
      cls: mine ? "tr-me" : `tr-them ${turned ? "tr-turned" : ""}`,
      text,
      prev,
      size: latest
        ? "clamp(26px, 3.3vw, 46px)"
        : "clamp(44px, 6vw, 84px)",
      hint: statusHint,
      m,
      teeth: hearing ? 1 : 0,
      mic: talking || hearing ? 0 : 1,
      bars: talking ? 1 : 0,
    };
  }

  const sides = [buildSide("them"), buildSide("me")];

  return (
    <div className="yappr-focus-dark text-[#3B0A1E]">
      {showPaywall && (
        <Paywall reason="low_balance" onClose={() => setShowPaywall(false)} />
      )}

      <div className="tr-live h-screen min-h-[620px] bg-[#3B0A1E]">
        {sides.map((s) => (
          <section
            key={s.key}
            className={`${s.cls} flex min-h-0 min-w-0 flex-col items-center justify-between gap-3 overflow-hidden`}
            aria-label={s.label}
            lang={s.id}
            style={{
              padding: "clamp(20px, 3vw, 44px)",
              borderRadius: "clamp(28px, 3.4vw, 44px)",
              background: s.bg,
            }}
          >
            <div
              dir={s.dir}
              aria-live="polite"
              className="flex min-h-0 w-full max-w-[560px] flex-1 flex-col justify-center gap-3.5 text-center"
            >
              {s.prev && (
                <p
                  className="tr-prev m-0 font-medium leading-[1.4]"
                  style={{ fontSize: "clamp(17px, 1.7vw, 22px)" }}
                >
                  {s.prev}
                </p>
              )}
              <p
                className="m-0 font-extrabold leading-[1.22]"
                style={{
                  fontFamily: s.font,
                  fontSize: s.size,
                  textWrap: "balance",
                }}
              >
                {s.text}
              </p>
            </div>

            <button
              type="button"
              className="mouth flex-none rounded-[90px] border-0 bg-transparent p-0"
              onClick={() => handleTap(s.key)}
              disabled={over}
              aria-label={s.hint}
              style={{ width: "clamp(150px, 19vw, 250px)" }}
            >
              <svg
                viewBox="0 0 400 260"
                aria-hidden="true"
                className="block h-auto w-full overflow-visible"
              >
                <defs>
                  <clipPath id={`tr-cut-${s.key}`}>
                    <path className="tr-lip" d={s.m.inner} />
                  </clipPath>
                </defs>
                <path className="tr-lip" d={s.m.outer} fill="#D4220E" />
                <path className="tr-lip" d={s.m.inner} fill="#3B0A1E" />
                <g clipPath={`url(#tr-cut-${s.key})`}>
                  <ellipse
                    cx="200"
                    cy={s.m.tongue}
                    rx="84"
                    ry="34"
                    fill="#FF7DAE"
                  />
                  <g opacity={s.teeth}>
                    {[87, 125, 163, 201, 239, 277].map((x) => (
                      <rect
                        key={x}
                        x={x}
                        y={s.m.ty}
                        width="35"
                        height="62"
                        rx="11"
                        fill="#fff"
                      />
                    ))}
                  </g>
                </g>
                <g
                  opacity={s.mic}
                  transform="translate(170 98) scale(2.5)"
                  fill="none"
                  stroke="#fff"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                >
                  <rect x="9" y="2.5" width="6" height="12" rx="3" fill="#fff" />
                  <path d="M5 11.5a7 7 0 0 0 14 0M12 18.5v3" />
                </g>
                <g opacity={s.bars}>
                  {[
                    { x: 132, y: 130, h: 16, d: "0.00s" },
                    { x: 148, y: 123, h: 30, d: "-0.17s" },
                    { x: 164, y: 116, h: 44, d: "-0.34s" },
                    { x: 180, y: 124, h: 28, d: "-0.51s" },
                    { x: 196, y: 113, h: 50, d: "-0.68s" },
                    { x: 212, y: 123, h: 30, d: "-0.85s" },
                    { x: 228, y: 117, h: 42, d: "-1.02s" },
                    { x: 244, y: 125, h: 26, d: "-1.19s" },
                    { x: 260, y: 130, h: 16, d: "-1.36s" },
                  ].map((b) => (
                    <rect
                      key={b.x}
                      className="mb"
                      x={b.x}
                      y={b.y}
                      width="8"
                      height={b.h}
                      rx="4"
                      fill="#FFD64A"
                      style={{ animationDelay: b.d }}
                    />
                  ))}
                </g>
              </svg>
            </button>

            <p
              dir={s.dir}
              role="status"
              className="m-0 flex-none text-[19px] font-bold leading-[1.3]"
            >
              {s.hint}
            </p>
          </section>
        ))}

        {/* Middle control bar */}
        <div
          className="tr-mid flex items-center justify-between gap-3 text-white"
          style={{ padding: "0 clamp(14px, 2vw, 28px)" }}
        >
          <button
            type="button"
            className="cta min-h-[48px] rounded-full border-2 border-[#FFB0CE] bg-transparent px-[22px] font-bold text-white"
            onClick={onEnd}
          >
            End
          </button>

          <p
            role="status"
            className="m-0 text-center font-semibold leading-[1.3]"
          >
            {over ? "Out of time" : `${sayDuration(countdown)} left`}
          </p>

          {over ? (
            <button
              type="button"
              className="cta cta-light min-h-[48px] rounded-full border-0 bg-[#FFD64A] px-[22px] font-bold text-[#3B0A1E]"
              onClick={() => setShowPaywall(true)}
            >
              Top up
            </button>
          ) : (
            <>
              <button
                type="button"
                className="tr-turn cta h-12 w-12 place-items-center rounded-full border-0 bg-[#61203A] p-0 text-white"
                aria-pressed={turned}
                aria-label="Turn their side to face them"
                onClick={() => setTurned((prev) => !prev)}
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
                  <path d="M19.5 12a7.5 7.5 0 1 1-2.4-5.5M19.5 3.5v4h-4" />
                </svg>
              </button>
              <span className="tr-turn-gap w-[82px]" />
            </>
          )}
        </div>
      </div>

      <RoomAudioRenderer />
    </div>
  );
}

/* ── Setup screen + Live wrapper ─────────────────────────────── */

export default function TranslatePage() {
  const [myLang, setMyLang] = useState("en");
  const [theirLang, setTheirLang] = useState("hi");
  const [pairInitialized, setPairInitialized] = useState(false);
  const [paywallReason, setPaywallReason] = useState<PaywallReason | null>(null);
  const [sessionData, setSessionData] = useState<{
    sessionId: string;
    token: string;
    serverUrl: string;
    maxSeconds: number;
  } | null>(null);

  const userQuery = api.user.me.useQuery();
  const user = userQuery.data;
  const initial = (user?.firstName || "Y").charAt(0).toUpperCase();
  const utils = api.useUtils();

  useLanguageFonts(ALL_UI_LANGUAGE_CODES);

  // Initialize language pair from localStorage or user's saved languages
  useEffect(() => {
    if (pairInitialized) return;
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { me?: string; them?: string };
        if (parsed.me && parsed.them && parsed.me !== parsed.them) {
          setMyLang(parsed.me);
          setTheirLang(parsed.them);
          setPairInitialized(true);
          return;
        }
      }
    } catch {
      // ignore localStorage errors
    }
    if (user) {
      const me = user.nativeLanguage || "en";
      const them =
        user.targetLanguage && user.targetLanguage !== me
          ? user.targetLanguage
          : me === "hi"
            ? "en"
            : "hi";
      setMyLang(me);
      setTheirLang(them);
      setPairInitialized(true);
    }
  }, [user, pairInitialized]);

  const startMutation = api.translator.start.useMutation({
    onSuccess(data) {
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ me: myLang, them: theirLang }),
        );
      } catch {
        // ignore
      }
      setSessionData(data);
      captureClientEvent("translator_session_started", {
        myLang,
        theirLang,
      });
    },
    onError(err) {
      if (err.message === "OUT_OF_TIME") {
        setPaywallReason(user?.planActive ? "out_of_minutes" : "trial_ended");
      }
    },
  });

  const endMutation = api.translator.end.useMutation({
    onSuccess() {
      captureClientEvent("translator_session_ended", {
        myLang,
        theirLang,
      });
      setSessionData(null);
      void utils.user.me.invalidate();
    },
  });

  function pickLanguage(side: "me" | "them", id: string) {
    if (side === "me") {
      if (id === theirLang) {
        setMyLang(theirLang);
        setTheirLang(myLang);
      } else {
        setMyLang(id);
      }
    } else {
      if (id === myLang) {
        setMyLang(theirLang);
        setTheirLang(myLang);
      } else {
        setTheirLang(id);
      }
    }
  }

  function handleSwap() {
    setMyLang(theirLang);
    setTheirLang(myLang);
  }

  function handleStart() {
    if (!myLang || !theirLang || myLang === theirLang) return;
    startMutation.mutate({ myLanguage: myLang, theirLanguage: theirLang });
  }

  const handleEnd = useCallback(() => {
    if (sessionData) {
      endMutation.mutate({ sessionId: sessionData.sessionId });
    }
  }, [sessionData, endMutation]);

  useEffect(() => {
    return () => {
      if (sessionData) {
        navigator.sendBeacon?.(
          "/api/beacon",
          JSON.stringify({
            type: "translator_end",
            sessionId: sessionData.sessionId,
          }),
        );
      }
    };
  }, [sessionData]);

  const translatingSeconds = user
    ? Math.floor(user.secondsRemaining / TRANSLATOR_RATE)
    : 0;
  const over = user ? translatingSeconds <= 0 || !user.planActive : false;
  const low = user ? translatingSeconds < 120 : false;

  const meUI = getLanguageUI(myLang);
  const themUI = getLanguageUI(theirLang);

  return (
    <div className="text-[#3B0A1E]" style={{ fontSize: 18 }}>
      <style>{`
        .tr-lip { transition: d 0.22s ease-out; }
        .tr-lang { transition: scale 0.15s; }
        .tr-lang:hover { scale: 1.03; }
        .tr-lang:active { scale: 0.97; }
        .tr-swap {
          left: 50%; top: 50%; translate: -50% -50%;
          transition: rotate 0.35s cubic-bezier(.2,.9,.3,1.3);
        }
        .tr-swap:hover { rotate: 180deg; }
        .tr-bar-top > * { flex: 1 1 0; }
        .tr-bar-top > h1 { flex: 0 0 auto; }
        .tr-live {
          display: grid;
          box-sizing: border-box;
          padding: 0 12px 12px;
          gap: 0 12px;
          grid-template: "mid mid" 76px "me them" minmax(0,1fr) / minmax(0,1fr) minmax(0,1fr);
        }
        .tr-me { grid-area: me; }
        .tr-them { grid-area: them; }
        .tr-mid { grid-area: mid; }
        .tr-turn { display: none; }
        .tr-live p { word-break: auto-phrase; }
        @media (max-width: 860px) {
          .tr-swap { rotate: 90deg; }
          .tr-swap:hover { rotate: 270deg; }
          .tr-live {
            padding: 8px;
            gap: 0;
            grid-template: "them" minmax(0,1fr) "mid" 68px "me" minmax(0,1fr) / minmax(0,1fr);
          }
          .tr-turned { rotate: 180deg; }
          .tr-turn { display: grid; }
          .tr-turn-gap { display: none; }
          .tr-go {
            position: sticky;
            bottom: 0;
            margin: 0 -24px;
            padding: 12px 16px 16px;
            background: #FFEDF3;
          }
          .tr-go > button { flex: 1; max-width: 460px; }
        }
        @media (max-width: 767px) {
          .tr-go {
            bottom: 72px;
            margin: 0 -20px;
          }
          .tr-lang[aria-pressed="true"] { order: -1; }
        }
        @media (max-width: 560px) {
          .tr-side-gap { display: none; }
        }
        @media (max-height: 900px) and (max-width: 860px) {
          .tr-prev { display: none; }
        }
        @media (prefers-reduced-motion: reduce) {
          .mb { animation: none !important; }
          .tr-lip, .mouth, .cta, .tr-lang, .tr-swap { transition: none !important; }
        }
      `}</style>

      {sessionData ? (
        <LiveKitRoom
          serverUrl={sessionData.serverUrl}
          token={sessionData.token}
          connect={true}
          audio={true}
          video={false}
        >
          <TranslateRoom
            maxSeconds={sessionData.maxSeconds}
            myLanguage={myLang}
            theirLanguage={theirLang}
            onEnd={handleEnd}
          />
        </LiveKitRoom>
      ) : (
        <div className="yappr-focus-light min-h-screen bg-[#FFEDF3] px-5 pb-[88px] md:px-6 md:pb-14">
          {paywallReason && (
            <Paywall
              reason={paywallReason}
              onClose={() => setPaywallReason(null)}
            />
          )}

          <header className="tr-bar-top mx-auto flex min-h-[72px] max-w-[1200px] items-center justify-between gap-4 md:min-h-[88px]">
            <Link
              href="/dashboard"
              className="plain hidden min-h-[44px] items-center gap-1.5 font-semibold text-[#3B0A1E] no-underline hover:text-[#D4220E] md:inline-flex"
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
              Dashboard
            </Link>

            <h1
              className="font-display m-0 text-left font-black leading-[1.1] md:text-center"
              style={{
                fontStretch: "108%",
                fontSize: "clamp(24px, 2.4vw, 26px)",
              }}
            >
              Live translator
            </h1>

            <Link
              href="/settings"
              aria-label="Settings and account"
              className="grid h-12 w-12 flex-none place-items-center rounded-full bg-[#3B0A1E] font-bold text-white no-underline md:hidden"
            >
              {initial}
            </Link>
            <span className="tr-side-gap hidden md:block" />
          </header>

          <main className="mx-auto flex max-w-[1200px] flex-col gap-4 md:gap-6">
            {/* Time banner */}
            <section
              aria-label="Translating time"
              className="flex items-center justify-between gap-3 rounded-[26px] py-3 pl-[18px] pr-3 md:flex-wrap md:gap-x-6 md:gap-y-3 md:rounded-[28px] md:py-3.5 md:pl-6 md:pr-4"
              style={{
                background: low ? "#D4220E" : "#FFCFE0",
                color: low ? "#fff" : "#3B0A1E",
              }}
            >
              <p
                role="status"
                className="m-0 min-w-0 flex-[1_1_240px] text-[17px] leading-[1.35] md:text-[18px] md:leading-[1.45]"
              >
                <strong className="md:text-[20px]">
                  {!user
                    ? "Checking translating time..."
                    : over
                      ? "You’re out of translating time."
                      : `${sayDuration(translatingSeconds)} of translating left.`}
                </strong>{" "}
                {low
                  ? "Top up first, or the conversation will cut out."
                  : `Translating uses your time ${TRANSLATOR_RATE} times as fast as a lesson.`}
              </p>

              <button
                type="button"
                className="cta min-h-[48px] flex-none rounded-full px-5 text-[17px] font-bold text-[#3B0A1E] md:px-[26px] md:text-[18px]"
                onClick={() =>
                  setPaywallReason(
                    over
                      ? user?.planActive
                        ? "out_of_minutes"
                        : "plan_expired"
                      : "low_balance",
                  )
                }
                style={{
                  border: `2px solid ${low ? "#fff" : "#3B0A1E"}`,
                  background: low ? "#fff" : "transparent",
                }}
              >
                Top up
              </button>
            </section>

            {/* Dual language cards + swap button */}
            <div className="relative flex flex-wrap gap-3.5 md:gap-5">
              {/* I speak */}
              <section
                aria-label="I speak"
                className="flex min-w-0 flex-[1_1_400px] flex-col gap-2 overflow-hidden rounded-[44px_44px_44px_6px] bg-[#FFD64A] pb-[22px] pt-[18px] md:gap-[22px] md:pb-[34px] md:pt-[30px]"
                style={{
                  paddingLeft: "clamp(22px, 3vw, 40px)",
                  paddingRight: "clamp(22px, 3vw, 40px)",
                }}
              >
                <div className="flex flex-col gap-1">
                  <h2 className="m-0 text-[20px] font-bold">I speak</h2>
                  <p
                    lang={meUI.id}
                    dir={meUI.dir}
                    aria-hidden="true"
                    className="m-0 min-h-[1.35em] whitespace-nowrap text-left font-extrabold leading-[1.35]"
                    style={{
                      fontFamily: meUI.font,
                      fontSize: "clamp(46px, 5.6vw, 78px)",
                    }}
                  >
                    {meUI.hi}
                  </p>
                </div>

                <div
                  role="group"
                  aria-label="I speak"
                  className="hscroll -mx-[22px] flex gap-2 overflow-x-auto px-[22px] md:mx-0 md:grid md:overflow-visible md:px-0"
                  style={{
                    gridTemplateColumns:
                      "repeat(auto-fill, minmax(min(112px, 100%), 1fr))",
                  }}
                >
                  {LANGUAGES_UI.map((l) => {
                    const on = myLang === l.id;
                    return (
                      <button
                        key={l.id}
                        type="button"
                        className="tr-lang flex min-h-[58px] min-w-[104px] flex-none flex-col justify-center rounded-[18px] px-3.5 py-1.5 text-left md:min-h-[60px] md:min-w-0 md:px-3"
                        aria-pressed={on}
                        aria-label={l.en}
                        onClick={() => pickLanguage("me", l.id)}
                        style={{
                          border: `2px solid ${on ? "#3B0A1E" : "transparent"}`,
                          background: on ? "#3B0A1E" : "#FFE690",
                          color: on ? "#fff" : "#3B0A1E",
                        }}
                      >
                        <span
                          lang={l.id}
                          className="text-[18px] font-bold leading-[1.25]"
                        >
                          {l.name}
                        </span>
                        {l.name !== l.en && (
                          <span className="text-[15px] leading-[1.25]">
                            {l.en}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* They speak */}
              <section
                aria-label="They speak"
                className="flex min-w-0 flex-[1_1_400px] flex-col gap-2 overflow-hidden rounded-[44px_44px_6px_44px] bg-[#A5DAF2] pb-[22px] pt-[18px] md:gap-[22px] md:pb-[34px] md:pt-[30px]"
                style={{
                  paddingLeft: "clamp(22px, 3vw, 40px)",
                  paddingRight: "clamp(22px, 3vw, 40px)",
                }}
              >
                <div className="flex flex-col gap-1">
                  <h2 className="m-0 text-[20px] font-bold">They speak</h2>
                  <p
                    lang={themUI.id}
                    dir={themUI.dir}
                    aria-hidden="true"
                    className="m-0 min-h-[1.35em] whitespace-nowrap text-left font-extrabold leading-[1.35]"
                    style={{
                      fontFamily: themUI.font,
                      fontSize: "clamp(46px, 5.6vw, 78px)",
                    }}
                  >
                    {themUI.hi}
                  </p>
                </div>

                <div
                  role="group"
                  aria-label="They speak"
                  className="hscroll -mx-[22px] flex gap-2 overflow-x-auto px-[22px] md:mx-0 md:grid md:overflow-visible md:px-0"
                  style={{
                    gridTemplateColumns:
                      "repeat(auto-fill, minmax(min(112px, 100%), 1fr))",
                  }}
                >
                  {LANGUAGES_UI.map((l) => {
                    const on = theirLang === l.id;
                    return (
                      <button
                        key={l.id}
                        type="button"
                        className="tr-lang flex min-h-[58px] min-w-[104px] flex-none flex-col justify-center rounded-[18px] px-3.5 py-1.5 text-left md:min-h-[60px] md:min-w-0 md:px-3"
                        aria-pressed={on}
                        aria-label={l.en}
                        onClick={() => pickLanguage("them", l.id)}
                        style={{
                          border: `2px solid ${on ? "#3B0A1E" : "transparent"}`,
                          background: on ? "#3B0A1E" : "#CBEAF8",
                          color: on ? "#fff" : "#3B0A1E",
                        }}
                      >
                        <span
                          lang={l.id}
                          className="text-[18px] font-bold leading-[1.25]"
                        >
                          {l.name}
                        </span>
                        {l.name !== l.en && (
                          <span className="text-[15px] leading-[1.25]">
                            {l.en}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Center swap button */}
              <button
                type="button"
                className="tr-swap absolute grid h-[62px] w-[62px] place-items-center rounded-full border-[5px] border-[#FFEDF3] bg-[#3B0A1E] text-white md:h-[68px] md:w-[68px]"
                aria-label="Swap languages"
                onClick={handleSwap}
              >
                <svg
                  width="26"
                  height="26"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M4 8.5h15M15 4.5l4 4-4 4M20 15.5H5M9 11.5l-4 4 4 4" />
                </svg>
              </button>
            </div>

            <div className="flex flex-col items-center gap-3.5 pt-1 text-center">
              <p
                className="m-0 max-w-[34em] leading-[1.5]"
                style={{ textWrap: "balance" }}
              >
                Put the phone between you. Each person taps their own side to
                talk.
              </p>
            </div>

            <div className="tr-go flex justify-center">
              <button
                type="button"
                className="cta min-h-[68px] rounded-full border-0 bg-[#3B0A1E] font-bold text-white disabled:opacity-50"
                disabled={startMutation.isPending}
                onClick={
                  over
                    ? () =>
                        setPaywallReason(
                          user?.planActive ? "out_of_minutes" : "plan_expired",
                        )
                    : handleStart
                }
                style={{
                  padding: "0 clamp(14px, 3vw, 44px)",
                  fontSize: "clamp(18px, 1.8vw, 22px)",
                }}
              >
                {startMutation.isPending
                  ? "Starting..."
                  : over
                    ? "Top up to translate"
                    : `Translate ${meUI.en} and ${themUI.en}`}
              </button>
            </div>
          </main>
          <MobileNav active="translate" />
        </div>
      )}
    </div>
  );
}
