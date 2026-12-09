import { ImagePlus, Trash2 } from "lucide-react";
import { useRef, useState, type ChangeEvent, type DragEvent } from "react";

import { compressImageIfNeeded } from "../utils/imageCompression";

const ACCEPTED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

export interface PhotoUploadDropzoneProps {
  photoFile: File | null;
  photoPreviewUrl: string | null;
  errorMessage?: string;
  onFileAccepted: (file: File, previewUrl: string) => void;
  onFileError: (message: string) => void;
  onRemove: () => void;
}

export function PhotoUploadDropzone({
  photoFile,
  photoPreviewUrl,
  errorMessage,
  onFileAccepted,
  onFileError,
  onRemove,
}: PhotoUploadDropzoneProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleSelectedFile = async (file: File | undefined) => {
    if (!file) return;

    if (
      !ACCEPTED_MIME_TYPES.includes(
        file.type as (typeof ACCEPTED_MIME_TYPES)[number],
      )
    ) {
      onFileError(
        "Unsupported format. Please upload a JPEG, PNG, or WebP image.",
      );
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      onFileError("Image exceeds the 5 MB maximum upload size.");
      return;
    }

    const preparedFile = await compressImageIfNeeded(file);
    const nextPreviewUrl = URL.createObjectURL(preparedFile);
    onFileAccepted(preparedFile, nextPreviewUrl);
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

  return (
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
          <ImagePlus className="h-7 w-7 text-muted-ink" aria-hidden="true" />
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
              onClick={onRemove}
              aria-label="Remove uploaded photograph"
              className="inline-flex shrink-0 items-center gap-1 rounded-editorial border border-hairline px-2.5 py-1.5 text-xs font-medium text-red-700 transition-colors hover:bg-red-500/10 dark:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Remove
            </button>
          </div>
        </div>
      )}

      {errorMessage && (
        <p role="alert" className="mt-1.5 text-xs text-red-700 dark:text-red-400">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
