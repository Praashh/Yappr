import { useCallback, useMemo, useRef, useState } from "react";

type SpeechRecognitionLike = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
};

export function useMicRecorder() {
  const [mouthLevel, setMouthLevel] = useState(0.55);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [transcript, setTranscript] = useState("");
  const [micError, setMicError] = useState<string | null>(null);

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
    // Don't kill the stream/audioCtx here — the MediaRecorder fires
    // ondataavailable + onstop asynchronously after .stop(). Tearing
    // down the stream before those events fire drops the recorded data.
    // Cleanup happens in the onstop handler instead.
  }, []);

  const startCapture = useCallback(async () => {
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
          const mimeType =
            recorder.mimeType ||
            (chunks[0] instanceof Blob ? chunks[0].type : "") ||
            "audio/webm";
          const blob = new Blob(chunks, { type: mimeType });
          const url = URL.createObjectURL(blob);
          setAudioUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            return url;
          });
        }
        // Now safe to tear down the stream and audio context
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((track) => track.stop());
          streamRef.current = null;
        }
        if (audioCtxRef.current) {
          void audioCtxRef.current.close().catch(() => undefined);
          audioCtxRef.current = null;
        }
      };
      recorder.start(250);

      startVolumeMeter(stream);
      startSpeechRecognition();
    } catch {
      setMicError(
        "Microphone access is blocked. Allow mic permission in your browser to record your voice.",
      );
    }
  }, []);

  function startVolumeMeter(stream: MediaStream) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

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

  function startSpeechRecognition() {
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

    if (!SpeechRec) return;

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

  const hasStream = useCallback(() => Boolean(streamRef.current), []);

  const resetForRecording = useCallback(() => {
    setTranscript("");
    setAudioUrl(null);
    setMouthLevel(0.55);
  }, []);

  return useMemo(
    () => ({
      mouthLevel,
      setMouthLevel,
      audioUrl,
      transcript,
      micError,
      stopMedia,
      startCapture,
      hasStream,
      resetForRecording,
    }),
    [
      mouthLevel,
      audioUrl,
      transcript,
      micError,
      stopMedia,
      startCapture,
      hasStream,
      resetForRecording,
    ],
  );
}
