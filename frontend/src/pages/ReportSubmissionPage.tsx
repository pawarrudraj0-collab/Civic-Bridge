import {
  AlertCircle,
  ImagePlus,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  Trash2,
} from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from "react";

import { AnalysisResults } from "../components/AnalysisResults";
import { INDIAN_STATES } from "../data/demoReports";
import { analyzeReport } from "../services/api";
import type { CivicAnalysisResponse } from "../types/civic";
import { compressImageIfNeeded } from "../utils/imageCompression";

const ACCEPTED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

interface FormErrors {
  submission?: string;
  description?: string;
  observationDate?: string;
  photo?: string;
}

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

export function ReportSubmissionPage() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const resultsRef = useRef<HTMLDivElement | null>(null);

  const [description, setDescription] = useState("");
  const [stateName, setStateName] = useState("");
  const [city, setCity] = useState("");
  const [locality, setLocality] = useState("");
  const [observationDate, setObservationDate] = useState("");

  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [errors, setErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] =
    useState<CivicAnalysisResponse | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [dictationNote, setDictationNote] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (photoPreviewUrl) {
        URL.revokeObjectURL(photoPreviewUrl);
      }
    };
  }, [photoPreviewUrl]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const todayIso = new Date().toISOString().split("T")[0] ?? "";

  const toggleDictation = () => {
    setDictationNote(null);

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setDictationNote(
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
          setDescription((prev) =>
            prev.trim() ? `${prev.trim()} ${chunk}` : chunk,
          );
          setErrors((prev) => ({
            ...prev,
            description: undefined,
            submission: undefined,
          }));
        }
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        setIsListening(false);
        if (
          event.error === "not-allowed" ||
          event.error === "service-not-allowed"
        ) {
          setDictationNote(
            "Microphone permission was denied. Allow microphone access or type your report below.",
          );
        } else if (event.error !== "aborted") {
          setDictationNote(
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
      setDictationNote(
        "Unable to start voice dictation in this browser context.",
      );
    }
  };

  const applySamplePreset = (preset: "road_hazard" | "incomplete_garbage") => {
    setErrors({});
    setSubmitError(null);
    setAnalysisResult(null);
    setDictationNote(null);

    if (preset === "road_hazard") {
      setDescription(
        "Two concrete slabs covering the roadside stormwater drain have caved in opposite Metro Pillar 42 on 100 Feet Road. Pedestrians and two-wheelers are forced into moving traffic during evening peak hours.",
      );
      setStateName("Karnataka");
      setCity("Bengaluru");
      setLocality("Indiranagar, 100 Feet Road");
      setObservationDate(todayIso);
    } else {
      setDescription(
        "Huge pile of uncollected garbage and construction rubble dumped on the corner near the market road since three days, blocking half the lane.",
      );
      setStateName("Maharashtra");
      setCity("Mumbai");
      setLocality("");
      setObservationDate("");
      removePhoto();
    }
  };

  const handleSelectedFile = async (file: File | undefined) => {
    if (!file) return;

    if (
      !ACCEPTED_MIME_TYPES.includes(
        file.type as (typeof ACCEPTED_MIME_TYPES)[number],
      )
    ) {
      setErrors((prev) => ({
        ...prev,
        photo: "Unsupported format. Please upload a JPEG, PNG, or WebP image.",
      }));
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      setErrors((prev) => ({
        ...prev,
        photo: "Image exceeds the 5 MB maximum upload size.",
      }));
      return;
    }

    const preparedFile = await compressImageIfNeeded(file);

    setPhotoPreviewUrl((prevUrl) => {
      if (prevUrl) {
        URL.revokeObjectURL(prevUrl);
      }
      return URL.createObjectURL(preparedFile);
    });
    setPhotoFile(preparedFile);
    setErrors((prev) => ({ ...prev, photo: undefined, submission: undefined }));
  };

  const handleFileInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    void handleSelectedFile(event.target.files?.[0]);
    event.target.value = "";
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    void handleSelectedFile(event.dataTransfer.files?.[0]);
  };

  const removePhoto = () => {
    if (photoPreviewUrl) {
      URL.revokeObjectURL(photoPreviewUrl);
    }
    setPhotoFile(null);
    setPhotoPreviewUrl(null);
    setErrors((prev) => ({ ...prev, photo: undefined }));
  };

  const validateForm = (): FormErrors => {
    const nextErrors: FormErrors = {};
    const trimmedDesc = description.trim();

    if (!trimmedDesc && !photoFile) {
      nextErrors.submission =
        "Please provide an incident description, a photograph, or both.";
    } else if (trimmedDesc && !photoFile && trimmedDesc.length < 10) {
      nextErrors.description =
        "Text-only submissions must be at least 10 characters long.";
    } else if (trimmedDesc.length > 4000) {
      nextErrors.description =
        "Incident description must not exceed 4000 characters.";
    }

    if (observationDate && todayIso && observationDate > todayIso) {
      nextErrors.observationDate = "Observation date cannot be in the future.";
    }

    return nextErrors;
  };

  const runAnalysis = async () => {
    setSubmitError(null);
    const validationErrors = validateForm();
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await analyzeReport({
        description,
        state: stateName,
        city,
        locality,
        observedAt: observationDate,
        image: photoFile,
      });
      setAnalysisResult(result);
      setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: "smooth" });
      }, 50);
    } catch (err) {
      setAnalysisResult(null);
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Unable to analyze the report right now.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await runAnalysis();
  };

  const handleEditResubmit = () => {
    setAnalysisResult(null);
    setSubmitError(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      <div className="max-w-2xl">
        <p className="font-mono text-xs uppercase tracking-widest text-accent">
          Citizen Intake · Gemini Multimodal Analysis
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          Submit a civic incident report
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-ink sm:text-base">
          Provide a written description, an incident photograph, or both.
          CivicBridge extracts structured civic intelligence via Gemini and
          surfaces missing information before independent verification.
        </p>
      </div>

      {errors.submission && (
        <div
          role="alert"
          className="mt-6 flex items-start gap-2.5 rounded-editorial border border-red-700/35 bg-red-500/10 p-4 text-xs text-red-800 dark:border-red-400/40 dark:text-red-300"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errors.submission}</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        noValidate
        className="mt-8 grid gap-8 lg:grid-cols-12"
      >
        <div className="space-y-6 lg:col-span-7">
          {/* Description */}
          <div>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] uppercase tracking-wider text-muted-ink">
                Quick Test Presets:
              </span>
              <button
                type="button"
                onClick={() => applySamplePreset("road_hazard")}
                className="rounded-editorial border border-hairline bg-surface px-2.5 py-1 text-xs text-ink transition-colors hover:bg-surface-alt"
              >
                Load Sample: Road Hazard
              </button>
              <button
                type="button"
                onClick={() => applySamplePreset("incomplete_garbage")}
                className="rounded-editorial border border-hairline bg-surface px-2.5 py-1 text-xs text-ink transition-colors hover:bg-surface-alt"
              >
                Load Sample: Incomplete Garbage Report
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="incident-description"
                className="block text-sm font-medium text-ink"
              >
                Incident description
              </label>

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
            </div>

            <p className="mt-1 text-xs text-muted-ink">
              Optional if you attach a photograph. Include what failed, nearby
              landmarks, and impact.
            </p>
            {dictationNote && (
              <p
                role="status"
                aria-live="polite"
                className="mt-1.5 text-xs text-muted-ink"
              >
                {dictationNote}
              </p>
            )}
            <textarea
              id="incident-description"
              rows={5}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (errors.description || errors.submission) {
                  setErrors((prev) => ({
                    ...prev,
                    description: undefined,
                    submission: undefined,
                  }));
                }
              }}
              placeholder="e.g., Broken concrete drain slab opposite Metro Pillar 42 on 100 Feet Road..."
              aria-invalid={Boolean(errors.description)}
              aria-describedby={
                errors.description ? "description-error" : undefined
              }
              className="mt-2 w-full rounded-editorial border border-hairline bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-muted-ink/70"
            />
            {errors.description && (
              <p
                id="description-error"
                className="mt-1.5 text-xs text-red-700 dark:text-red-400"
              >
                {errors.description}
              </p>
            )}
          </div>

          {/* Location Grid */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="incident-state"
                className="block text-sm font-medium text-ink"
              >
                State / UT
              </label>
              <select
                id="incident-state"
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                className="mt-2 w-full rounded-editorial border border-hairline bg-surface px-3 py-2.5 text-sm text-ink"
              >
                <option value="">Not specified</option>
                {INDIAN_STATES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="incident-city"
                className="block text-sm font-medium text-ink"
              >
                City
              </label>
              <input
                id="incident-city"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g., Bengaluru"
                className="mt-2 w-full rounded-editorial border border-hairline bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-muted-ink/70"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="incident-locality"
                className="block text-sm font-medium text-ink"
              >
                Locality / Ward / Street
              </label>
              <input
                id="incident-locality"
                type="text"
                value={locality}
                onChange={(e) => setLocality(e.target.value)}
                placeholder="e.g., Indiranagar, 100 Feet Road"
                className="mt-2 w-full rounded-editorial border border-hairline bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-muted-ink/70"
              />
            </div>

            <div>
              <label
                htmlFor="observation-date"
                className="block text-sm font-medium text-ink"
              >
                Observation date
              </label>
              <input
                id="observation-date"
                type="date"
                max={todayIso}
                value={observationDate}
                onChange={(e) => {
                  setObservationDate(e.target.value);
                  if (errors.observationDate) {
                    setErrors((prev) => ({
                      ...prev,
                      observationDate: undefined,
                    }));
                  }
                }}
                aria-invalid={Boolean(errors.observationDate)}
                aria-describedby={
                  errors.observationDate ? "date-error" : undefined
                }
                className="mt-2 w-full rounded-editorial border border-hairline bg-surface px-3.5 py-2.5 text-sm text-ink"
              />
              {errors.observationDate && (
                <p
                  id="date-error"
                  className="mt-1.5 text-xs text-red-700 dark:text-red-400"
                >
                  {errors.observationDate}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Photograph Upload & Submit */}
        <div className="space-y-6 lg:col-span-5">
          <div>
            <label
              htmlFor="incident-photo"
              className="block text-sm font-medium text-ink"
            >
              Incident photograph (optional)
            </label>
            <p className="mt-1 text-xs text-muted-ink">
              Accepted formats: JPEG, PNG, WebP. Maximum size: 5 MB.
            </p>

            {!photoPreviewUrl ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`mt-2 flex flex-col items-center justify-center rounded-editorial border border-dashed px-4 py-10 text-center transition-colors ${
                  isDragging
                    ? "border-accent bg-surface-alt"
                    : "border-hairline bg-surface hover:bg-surface-alt/60"
                }`}
              >
                <ImagePlus
                  className="h-7 w-7 text-muted-ink"
                  aria-hidden="true"
                />
                <p className="mt-3 text-sm font-medium text-ink">
                  Drag and drop an image here
                </p>
                <p className="mt-1 text-xs text-muted-ink">
                  or choose a file from your device
                </p>
                <input
                  ref={fileInputRef}
                  id="incident-photo"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileInputChange}
                  className="sr-only"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-4 rounded-editorial border border-hairline bg-canvas px-4 py-2 text-xs font-medium text-ink transition-colors hover:bg-surface-alt"
                >
                  Select Photograph
                </button>
              </div>
            ) : (
              <div className="mt-2 overflow-hidden rounded-editorial border border-hairline bg-surface">
                <img
                  src={photoPreviewUrl}
                  alt="Uploaded civic incident preview"
                  className="h-56 w-full object-cover"
                />
                <div className="flex items-center justify-between gap-3 border-t border-hairline px-3.5 py-2.5 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink">
                      {photoFile?.name}
                    </p>
                    <p className="font-mono text-muted-ink">
                      {photoFile
                        ? `${(photoFile.size / (1024 * 1024)).toFixed(2)} MB · ${photoFile.type}`
                        : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={removePhoto}
                    aria-label="Remove uploaded photograph"
                    className="inline-flex shrink-0 items-center gap-1 rounded-editorial border border-hairline px-2.5 py-1.5 text-xs font-medium text-red-700 transition-colors hover:bg-red-500/10 dark:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Remove
                  </button>
                </div>
              </div>
            )}

            {errors.photo && (
              <p className="mt-1.5 text-xs text-red-700 dark:text-red-400">
                {errors.photo}
              </p>
            )}
          </div>

          <div className="border-t border-hairline pt-4">
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-editorial bg-accent px-5 py-3 text-sm font-medium transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                  Analyzing with Gemini...
                </>
              ) : (
                "Analyze Incident Report"
              )}
            </button>
          </div>

          {submitError && (
            <div
              role="alert"
              className="space-y-3 rounded-editorial border border-red-700/35 bg-red-500/10 p-4 text-xs leading-relaxed text-red-800 dark:border-red-400/40 dark:text-red-300"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-semibold">Analysis failed</p>
                  <p className="mt-1">{submitError}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void runAnalysis()}
                disabled={isSubmitting}
                className="inline-flex items-center gap-1.5 rounded-editorial border border-red-700/35 bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-alt"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry Analysis
              </button>
            </div>
          )}
        </div>
      </form>

      {/* AI Processing / Results / Empty State */}
      <div ref={resultsRef} className="mt-10 border-t border-hairline pt-8">
        {isSubmitting && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-3 rounded-editorial border border-hairline bg-surface p-6 text-sm text-ink"
          >
            <Loader2
              className="h-5 w-5 animate-spin text-accent"
              aria-hidden="true"
            />
            <div>
              <p className="font-medium">
                Extracting structured civic intelligence...
              </p>
              <p className="text-xs text-muted-ink">
                Gemini is analyzing your report without persisting data or
                bypassing verification.
              </p>
            </div>
          </div>
        )}

        {!isSubmitting && analysisResult && (
          <AnalysisResults
            result={analysisResult}
            observedAt={observationDate}
            hasImage={Boolean(photoFile)}
            imageFile={photoFile}
            onEditResubmit={handleEditResubmit}
          />
        )}

        {!isSubmitting && !analysisResult && !submitError && (
          <div className="rounded-editorial border border-dashed border-hairline p-6 text-center text-xs text-muted-ink">
            Submit a description or photograph above to inspect Gemini&apos;s
            structured extraction, missing-information audit, and uncertainty
            notes.
          </div>
        )}
      </div>
    </div>
  );
}
