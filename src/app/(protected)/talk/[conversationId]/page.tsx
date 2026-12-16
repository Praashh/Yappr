"use client";

import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  LiveKitRoom,
  RoomAudioRenderer,
  useConnectionState,
  useDataChannel,
  useVoiceAssistant,
} from "@livekit/components-react";
import { ConnectionState } from "livekit-client";
import { api } from "~/trpc/react";
import { Paywall } from "~/components/Paywall";
import { FREE_TRIAL_SECONDS } from "~/lib/time";

function formatCountdown(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

interface TranscriptEntry {
  id: string;
  role: "USER" | "AGENT";
  text: string;
  timestamp: number;
}

function TalkRoom({
  conversationId,
  maxSeconds,
  onEnd,
}: {
  conversationId: string;
  maxSeconds: number;
  onEnd: (timedOut?: boolean) => void;
}) {
  const [countdown, setCountdown] = useState(maxSeconds);
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [showLowBanner, setShowLowBanner] = useState(false);
  const [showPaywall, setShowPaywall] = useState(false);
  const transcriptEndRef = useRef<HTMLDivElement>(null);
  const connectionState = useConnectionState();
  const voiceAssistant = useVoiceAssistant();

  // Countdown timer
  useEffect(() => {
    if (connectionState !== ConnectionState.Connected) return;

    const interval = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          onEnd(true);
          return 0;
        }
        // Show low-balance banner at 60 seconds
        if (prev === 61) setShowLowBanner(true);
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [connectionState, onEnd]);

  // Listen for data channel messages (transcriptions from agent)
  const onDataReceived = useCallback(
    (msg: { payload: Uint8Array }) => {
      try {
        const text = new TextDecoder().decode(msg.payload);
        const data = JSON.parse(text) as {
          type?: string;
          role?: string;
          text?: string;
        };
        if (data.type === "transcription" && data.text) {
          setTranscript((prev) => [
            ...prev,
            {
              id: crypto.randomUUID(),
              role: (data.role?.toUpperCase() === "USER" ? "USER" : "AGENT") as
                | "USER"
                | "AGENT",
              text: data.text!,
              timestamp: Date.now(),
            },
          ]);
        }
      } catch {
        // Not JSON or not a transcription — ignore
      }
    },
    [],
  );

  useDataChannel(onDataReceived);

  // Auto-scroll transcript
  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcript]);

  const isAgentSpeaking = voiceAssistant.state === "speaking";
  const isUserSpeaking = voiceAssistant.state === "listening";

  return (
    <div className="flex min-h-screen flex-col bg-ink text-stone-100">
      {/* Paywall modal (from low balance banner) */}
      {showPaywall && (
        <Paywall
          reason="low_balance"
          onClose={() => setShowPaywall(false)}
        />
      )}

      {/* Top bar */}
      <header className="flex items-center justify-between border-b border-white/10 px-4 py-3 sm:px-8">
        <span className="font-display text-lg font-bold text-pink">Yappr</span>
        <div className="flex items-center gap-4">
          <span
            className={`font-mono text-lg font-bold ${countdown <= 60 ? "text-lip" : "text-butter"}`}
          >
            {formatCountdown(countdown)}
          </span>
        </div>
      </header>

      {/* Low-balance banner */}
      {showLowBanner && countdown > 0 && countdown <= 60 && (
        <div className="flex items-center justify-center gap-3 bg-lip/20 px-4 py-2">
          <span className="text-sm font-medium text-lip">
            1 minute left
          </span>
          <button
            onClick={() => setShowPaywall(true)}
            className="rounded-full bg-lip px-3 py-1 text-xs font-semibold text-white transition hover:bg-lip/80"
          >
            Get more minutes
          </button>
        </div>
      )}

      {/* Speaking indicator */}
      <div className="flex flex-col items-center py-8">
        <div
          className={`flex h-24 w-24 items-center justify-center rounded-full transition-all ${
            isAgentSpeaking
              ? "bg-sky/30 ring-4 ring-sky/50"
              : isUserSpeaking
                ? "bg-lip/30 ring-4 ring-lip/50"
                : "bg-white/10"
          }`}
        >
          <span className="text-3xl">
            {isAgentSpeaking ? "\uD83D\uDDE3\uFE0F" : isUserSpeaking ? "\uD83C\uDFA4" : "\u23F3"}
          </span>
        </div>
        <p className="mt-3 text-sm text-stone-400">
          {connectionState === ConnectionState.Connecting
            ? "Connecting..."
            : isAgentSpeaking
              ? "Agent is speaking"
              : isUserSpeaking
                ? "Your turn \u2014 speak now"
                : "Listening..."}
        </p>
      </div>

      {/* Transcript */}
      <div className="mx-auto w-full max-w-2xl flex-1 overflow-y-auto px-4 pb-32">
        {transcript.length === 0 && connectionState === ConnectionState.Connected && (
          <p className="text-center text-sm text-stone-600">
            Transcript will appear here as you talk...
          </p>
        )}
        {transcript.map((entry) => (
          <div
            key={entry.id}
            className={`mb-3 ${entry.role === "USER" ? "text-right" : "text-left"}`}
          >
            <span
              className={`inline-block max-w-[80%] rounded-2xl px-4 py-2 text-sm ${
                entry.role === "USER"
                  ? "bg-lip/20 text-stone-200"
                  : "bg-white/10 text-stone-300"
              }`}
            >
              {entry.text}
            </span>
          </div>
        ))}
        <div ref={transcriptEndRef} />
      </div>

      {/* End button */}
      <div className="fixed bottom-0 left-0 right-0 border-t border-white/10 bg-ink/80 p-4 backdrop-blur">
        <button
          onClick={() => onEnd(false)}
          className="cta mx-auto block w-full max-w-sm rounded-full bg-lip px-6 py-3 font-semibold text-white sm:w-auto"
        >
          End conversation
        </button>
      </div>

      <RoomAudioRenderer />
    </div>
  );
}

export default function TalkPage() {
  const params = useParams<{ conversationId: string }>();
  const router = useRouter();
  const [started, setStarted] = useState(false);
  const userQuery = api.user.me.useQuery();

  // Fetch conversation to get the token (we store it from the start mutation)
  const conversationQuery = api.conversation.get.useQuery(
    { id: params.conversationId },
    { enabled: !!params.conversationId },
  );

  // We need the LiveKit token — get it from sessionStorage (set by dashboard)
  const [livekitData, setLivekitData] = useState<{
    token: string;
    serverUrl: string;
    maxSeconds: number;
  } | null>(null);

  useEffect(() => {
    const stored = sessionStorage.getItem(
      `livekit_${params.conversationId}`,
    );
    if (stored) {
      setLivekitData(JSON.parse(stored));
      setStarted(true);
    }
  }, [params.conversationId]);

  const endMutation = api.conversation.end.useMutation({
    onSuccess(_data, _vars, _ctx) {
      sessionStorage.removeItem(`livekit_${params.conversationId}`);
    },
  });

  const handleEnd = useCallback(
    (timedOut?: boolean) => {
      if (endMutation.isPending) return;
      endMutation.mutate(
        { conversationId: params.conversationId },
        {
          onSuccess() {
            // Determine paywall reason if timed out
            if (timedOut) {
              const user = userQuery.data;
              const wasTrial =
                user &&
                user.secondsRemaining <= FREE_TRIAL_SECONDS &&
                !user.planExpiresAt;
              const reason = wasTrial ? "trial_ended" : "out_of_minutes";
              router.push(
                `/conversation/${params.conversationId}?paywall=${reason}`,
              );
            } else {
              router.push(`/conversation/${params.conversationId}`);
            }
          },
        },
      );
    },
    [endMutation, params.conversationId, router, userQuery.data],
  );

  if (!started || !livekitData) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ink text-stone-100">
        <div className="text-center">
          <p className="mb-4 text-stone-400">
            {conversationQuery.isLoading
              ? "Loading conversation..."
              : "Session data not found."}
          </p>
          {!conversationQuery.isLoading && (
            <button
              onClick={() => router.push("/dashboard")}
              className="cta rounded-full bg-lip px-6 py-2 text-white"
            >
              Back to dashboard
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <LiveKitRoom
      serverUrl={livekitData.serverUrl}
      token={livekitData.token}
      connect={true}
      audio={true}
      video={false}
    >
      <TalkRoom
        conversationId={params.conversationId}
        maxSeconds={livekitData.maxSeconds}
        onEnd={handleEnd}
      />
    </LiveKitRoom>
  );
}
