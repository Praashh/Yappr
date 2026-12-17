"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  LiveKitRoom,
  RoomAudioRenderer,
  useConnectionState,
  useDataChannel,
} from "@livekit/components-react";
import { ConnectionState } from "livekit-client";
import { api } from "~/trpc/react";
import { Paywall } from "~/components/Paywall";
import type { PaywallReason } from "~/components/Paywall";
import { LANGUAGES, getLanguageName } from "~/lib/languages";
import { TRANSLATOR_RATE } from "~/lib/plans";

function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

interface Caption {
  id: string;
  speaker: "me" | "them";
  original: string;
  originalLang: string;
  translation: string;
  translationLang: string;
  final: boolean;
}

/* ── Active translation session ───────────────────────────────── */

function TranslateRoom({
  sessionId,
  maxSeconds,
  myLanguage,
  theirLanguage,
  onEnd,
}: {
  sessionId: string;
  maxSeconds: number;
  myLanguage: string;
  theirLanguage: string;
  onEnd: () => void;
}) {
  const [countdown, setCountdown] = useState(maxSeconds);
  const [captions, setCaptions] = useState<Caption[]>([]);
  const [showLowBanner, setShowLowBanner] = useState(false);
  const [showPaywall, setShowPaywall] = useState(false);
  const [direction, setDirection] = useState<"auto" | "me" | "them">("auto");
  const [flipped, setFlipped] = useState(false);
  const [agentJoined, setAgentJoined] = useState(false);
  const [agentError, setAgentError] = useState(false);
  const captionEndRef = useRef<HTMLDivElement>(null);
  const connectionState = useConnectionState();

  // Agent join timeout (T9)
  useEffect(() => {
    if (connectionState !== ConnectionState.Connected) return;

    const timeout = setTimeout(() => {
      if (!agentJoined) {
        setAgentError(true);
      }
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
          onEnd();
          return 0;
        }
        if (prev === 61) setShowLowBanner(true);
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [connectionState, agentJoined, onEnd]);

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
        }
      } catch {
        // ignore
      }
    },
    [],
  );

  useDataChannel(onDataReceived);

  // Send direction override
  const sendDirection = useCallback(
    (speaker: "auto" | "me" | "them") => {
      setDirection(speaker);
      // Direction data message would be sent via LiveKit data channel
      // The agent reads this from the data channel
    },
    [],
  );

  // Auto-scroll
  useEffect(() => {
    captionEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [captions]);

  if (agentError) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-ink text-stone-100">
        <p className="mb-2 text-lg font-semibold text-lip">
          Translator couldn&apos;t connect
        </p>
        <p className="mb-6 text-sm text-stone-400">
          The translator agent didn&apos;t respond. No minutes were charged.
        </p>
        <button
          onClick={onEnd}
          className="cta rounded-full bg-lip px-6 py-3 font-semibold text-white"
        >
          Go back
        </button>
      </div>
    );
  }

  return (
    <div
      className="flex min-h-screen flex-col bg-ink text-stone-100"
      style={{ transform: flipped ? "rotate(180deg)" : undefined }}
    >
      {showPaywall && (
        <Paywall reason="low_balance" onClose={() => setShowPaywall(false)} />
      )}

      {/* Top bar */}
      <header className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <span className="font-display text-lg font-bold text-pink">Translate</span>
        <div className="flex items-center gap-3">
          <span
            className={`font-mono text-lg font-bold ${countdown <= 60 ? "text-lip" : "text-butter"}`}
          >
            {formatTime(countdown)}
          </span>
          <button
            onClick={() => setFlipped(!flipped)}
            className="rounded-full bg-white/10 px-3 py-1 text-xs"
            title="Flip for the other person"
          >
            Flip
          </button>
        </div>
      </header>

      {showLowBanner && countdown > 0 && countdown <= 60 && (
        <div className="flex items-center justify-center gap-3 bg-lip/20 px-4 py-2">
          <span className="text-sm font-medium text-lip">1 minute left</span>
          <button
            onClick={() => setShowPaywall(true)}
            className="rounded-full bg-lip px-3 py-1 text-xs font-semibold text-white"
          >
            Get more minutes
          </button>
        </div>
      )}

      {/* Language bar */}
      <div className="flex items-center justify-center gap-4 border-b border-white/10 px-4 py-2 text-sm text-stone-400">
        <span>{getLanguageName(myLanguage)}</span>
        <span>&harr;</span>
        <span>{getLanguageName(theirLanguage)}</span>
      </div>

      {/* Direction override (T6) */}
      <div className="flex justify-center gap-2 px-4 py-2">
        {(["auto", "me", "them"] as const).map((d) => (
          <button
            key={d}
            onClick={() => sendDirection(d)}
            className={`rounded-full px-3 py-1 text-xs font-medium transition ${
              direction === d
                ? "bg-butter text-ink"
                : "bg-white/5 text-stone-400 hover:bg-white/10"
            }`}
          >
            {d === "auto" ? "Auto" : d === "me" ? "I'm speaking" : "They're speaking"}
          </button>
        ))}
      </div>

      {/* Connection status */}
      {connectionState !== ConnectionState.Connected && (
        <div className="py-8 text-center text-stone-400">Connecting...</div>
      )}
      {connectionState === ConnectionState.Connected && !agentJoined && !agentError && (
        <div className="py-8 text-center text-stone-400">
          Translator is waking up&hellip;
        </div>
      )}

      {/* Captions (T5) */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        {captions.map((c) => (
          <div
            key={c.id}
            className={`mb-3 ${c.speaker === "me" ? "text-right" : "text-left"}`}
          >
            <span
              className={`inline-block max-w-[85%] rounded-2xl px-4 py-2 ${
                c.speaker === "me"
                  ? "bg-butter/20 text-stone-100"
                  : "bg-white/10 text-stone-200"
              }`}
            >
              <span className="block text-base">{c.translation}</span>
              <span className="block text-xs text-stone-500">{c.original}</span>
            </span>
          </div>
        ))}
        <div ref={captionEndRef} />
      </div>

      {/* Bottom */}
      <div className="border-t border-white/10 p-4 text-center">
        <p className="mb-2 text-xs text-stone-500">
          Live translation uses minutes at {TRANSLATOR_RATE}&times;
        </p>
        <button
          onClick={onEnd}
          className="cta rounded-full bg-lip px-8 py-3 font-semibold text-white"
        >
          Stop
        </button>
      </div>

      <RoomAudioRenderer />
    </div>
  );
}

/* ── Setup screen ─────────────────────────────────────────────── */

export default function TranslatePage() {
  const router = useRouter();
  const [myLang, setMyLang] = useState("");
  const [theirLang, setTheirLang] = useState("");
  const [paywallReason, setPaywallReason] = useState<PaywallReason | null>(null);
  const [sessionData, setSessionData] = useState<{
    sessionId: string;
    token: string;
    serverUrl: string;
    maxSeconds: number;
  } | null>(null);

  const userQuery = api.user.me.useQuery();
  const user = userQuery.data;
  const utils = api.useUtils();

  const startMutation = api.translator.start.useMutation({
    onSuccess(data) {
      setSessionData(data);
    },
    onError(err) {
      if (err.message === "OUT_OF_TIME") {
        setPaywallReason(user?.planActive ? "out_of_minutes" : "trial_ended");
      }
    },
  });

  const endMutation = api.translator.end.useMutation({
    onSuccess() {
      setSessionData(null);
      utils.user.me.invalidate();
    },
  });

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

  // End on unmount + sendBeacon (T8)
  useEffect(() => {
    return () => {
      if (sessionData) {
        // Best-effort end via beacon
        navigator.sendBeacon?.(
          "/api/beacon",
          JSON.stringify({ type: "translator_end", sessionId: sessionData.sessionId }),
        );
      }
    };
  }, [sessionData]);

  if (sessionData) {
    return (
      <LiveKitRoom
        serverUrl={sessionData.serverUrl}
        token={sessionData.token}
        connect={true}
        audio={true}
        video={false}
      >
        <TranslateRoom
          sessionId={sessionData.sessionId}
          maxSeconds={sessionData.maxSeconds}
          myLanguage={myLang}
          theirLanguage={theirLang}
          onEnd={handleEnd}
        />
      </LiveKitRoom>
    );
  }

  // Balance in translator time
  const translatorMinutes = user
    ? formatTime(Math.floor(user.secondsRemaining / TRANSLATOR_RATE))
    : "--:--";

  return (
    <div className="min-h-screen bg-ink text-stone-100">
      {paywallReason && (
        <Paywall reason={paywallReason} onClose={() => setPaywallReason(null)} />
      )}

      <header className="flex items-center justify-between border-b border-white/10 px-4 py-4 sm:px-8">
        <button
          onClick={() => router.push("/dashboard")}
          className="text-sm text-stone-400 hover:text-stone-200"
        >
          &larr; Dashboard
        </button>
        <span className="font-display text-lg font-bold text-pink">Live Translator</span>
        <div className="w-16" />
      </header>

      <main className="mx-auto flex max-w-md flex-col items-center px-4 py-12">
        <p className="mb-2 text-sm text-stone-400">
          Translator time: <span className="font-mono font-bold text-butter">{translatorMinutes}</span>
        </p>
        <p className="mb-8 text-xs text-stone-500">
          Live translation uses minutes at {TRANSLATOR_RATE}&times;
        </p>

        {/* My language */}
        <div className="mb-4 w-full">
          <label className="mb-2 block text-sm font-medium text-stone-400">
            My language
          </label>
          <div className="grid grid-cols-2 gap-2">
            {LANGUAGES.map((l) => (
              <button
                key={l.code}
                onClick={() => setMyLang(l.code)}
                className={`rounded-xl px-3 py-2.5 text-sm text-left transition ${
                  myLang === l.code
                    ? "bg-butter text-ink font-semibold"
                    : "bg-white/5 hover:bg-white/10"
                }`}
              >
                {l.flag} {l.name}
              </button>
            ))}
          </div>
        </div>

        {/* Swap button */}
        <button
          onClick={handleSwap}
          disabled={!myLang || !theirLang}
          className="mb-4 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold transition hover:bg-white/20 disabled:opacity-30"
        >
          &uarr;&darr; Swap
        </button>

        {/* Their language */}
        <div className="mb-8 w-full">
          <label className="mb-2 block text-sm font-medium text-stone-400">
            Their language
          </label>
          <div className="grid grid-cols-2 gap-2">
            {LANGUAGES.map((l) => (
              <button
                key={l.code}
                onClick={() => setTheirLang(l.code)}
                disabled={l.code === myLang}
                className={`rounded-xl px-3 py-2.5 text-sm text-left transition ${
                  theirLang === l.code
                    ? "bg-sky text-ink font-semibold"
                    : l.code === myLang
                      ? "cursor-not-allowed bg-white/[0.02] opacity-30"
                      : "bg-white/5 hover:bg-white/10"
                }`}
              >
                {l.flag} {l.name}
              </button>
            ))}
          </div>
        </div>

        {/* Start */}
        <button
          onClick={handleStart}
          disabled={!myLang || !theirLang || myLang === theirLang || startMutation.isPending}
          className="cta w-full rounded-full bg-lip py-4 text-lg font-bold text-white disabled:opacity-40"
        >
          {startMutation.isPending ? "Starting..." : "Start Translating"}
        </button>

        {myLang === theirLang && myLang && (
          <p className="mt-2 text-sm text-lip">Languages must be different</p>
        )}
      </main>
    </div>
  );
}
