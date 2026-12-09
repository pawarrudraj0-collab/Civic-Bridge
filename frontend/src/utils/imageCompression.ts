const COMPRESS_SIZE_THRESHOLD_BYTES = 500 * 1024; // 500 KB
const MAX_DIMENSION_PX = 1280;
const JPEG_QUALITY = 0.82;

function loadHtmlImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Failed to decode image"));
    };
    img.src = objectUrl;
  });
}

function canvasToJpegBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/jpeg", JPEG_QUALITY);
  });
}

/**
 * Downscale/compress images > 500 KB or > 1280px on their longest side to
 * JPEG (0.82 quality, max 1280px) before upload to minimize analysis latency.
 * Falls back to the original file if decoding or canvas export is unsupported.
 */
export async function compressImageIfNeeded(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) {
    return file;
  }

  try {
    const img = await loadHtmlImage(file);
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;

    if (!width || !height) {
      return file;
    }

    const longestSide = Math.max(width, height);
    const needsResize = longestSide > MAX_DIMENSION_PX;
    const needsCompress = file.size > COMPRESS_SIZE_THRESHOLD_BYTES;

    if (!needsResize && !needsCompress) {
      return file;
    }

    const scale = needsResize ? MAX_DIMENSION_PX / longestSide : 1;
    const targetWidth = Math.max(1, Math.round(width * scale));
    const targetHeight = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return file;
    }

    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
    const blob = await canvasToJpegBlob(canvas);
    if (!blob) {
      return file;
    }

    if (!needsResize && blob.size >= file.size) {
      return file;
    }

    const baseName = file.name.replace(/\.[^.]+$/, "") || "evidence";
    return new File([blob], `${baseName}.jpg`, {
      type: "image/jpeg",
      lastModified: Date.now(),
    });
  } catch {
    return file;
  }
}
