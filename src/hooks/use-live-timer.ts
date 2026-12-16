import { useCallback, useRef } from "react";

type Turn = {
  y?: string;
  said?: string;
  better?: string;
  why?: string;
};

export function useLiveTimer({
  setRunning,
  setPhase,
  setTurnIdx,
  setStepCount,
  setTicks,
  setMouthLevel,
}: {
  setRunning: (v: boolean) => void;
  setPhase: (v: "home" | "recording" | "recorded" | "live" | "review") => void;
  setTurnIdx: (v: number) => void;
  setStepCount: (v: number) => void;
  setTicks: (fn: (prev: number) => number) => void;
  setMouthLevel: (v: number) => void;
}) {
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const speakLine = useCallback((text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 1;
    window.speechSynthesis.speak(utter);
  }, []);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const startLiveTimer = useCallback(
    (turns: Turn[], initialTurn: number, initialN: number) => {
      clearTimer();
      setRunning(true);

      let curTurn = initialTurn;
      let curN = initialN;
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
            clearTimer();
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
    [clearTimer, speakLine, setRunning, setPhase, setTurnIdx, setStepCount, setTicks, setMouthLevel],
  );

  return { timerRef, clearTimer, startLiveTimer, speakLine };
}
