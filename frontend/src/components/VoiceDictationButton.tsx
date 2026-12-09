import { Mic, MicOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";

interface SpeechRecognitionResultAlternativeLike {
  readonly transcript: string;
}

interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly [index: number]: SpeechRecognitionResultAlternativeLike;
  readonly length: number;
}

interface SpeechRecognitionEventLike {
  readonly resultIndex: number;
  readonly results: {
    readonly length: number;
    readonly [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  readonly error: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export interface VoiceDictationButtonProps {
  onTranscriptChunk: (chunk: string) => void;
  onStatusChange: (note: string | null) => void;
}

export function VoiceDictationButton({
  onTranscriptChunk,
  onStatusChange,
}: VoiceDictationButtonProps) {
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const [isListening, setIsListening] = useState(false);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const toggleDictation = () => {
    onStatusChange(null);

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      onStatusChange(
        "Voice dictation is unavailable in this browser. Please type your report or use Chrome/Edge.",
      );
      return;
    }

    try {
      const recognition = new Ctor();
      recognition.lang = "en-IN";
      recognition.continuous = true;
      recognition.interimResults = false;

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        const parts: string[] = [];
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const item = event.results[i];
          if (item && item.isFinal && item[0]?.transcript) {
            parts.push(item[0].transcript.trim());
          }
        }
        const chunk = parts.join(" ").trim();
        if (chunk) {
          onTranscriptChunk(chunk);
        }
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        setIsListening(false);
        if (
          event.error === "not-allowed" ||
          event.error === "service-not-allowed"
        ) {
          onStatusChange(
            "Microphone permission was denied. Allow microphone access or type your report below.",
          );
        } else if (event.error !== "aborted") {
          onStatusChange(
            "Voice dictation paused. You can retry or continue typing.",
          );
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
      onStatusChange(
        "Unable to start voice dictation in this browser context.",
      );
    }
  };

  return (
    <button
      type="button"
      onClick={toggleDictation}
      aria-pressed={isListening}
      className={`inline-flex items-center gap-1.5 rounded-editorial border px-2.5 py-1 text-xs font-medium transition-colors ${
        isListening
          ? "border-accent bg-accent"
          : "border-hairline bg-surface text-ink hover:bg-surface-alt"
      }`}
    >
      {isListening ? (
        <>
          <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
          Listening... (Stop)
        </>
      ) : (
        <>
          <Mic className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
          Dictate Report
        </>
      )}
    </button>
  );
}
