import type { ComplaintAttachment } from '../domain/types';
import {
  MAX_ATTACHMENT_DATA_URL_CHARS,
  MAX_ATTACHMENTS_PER_COMPLAINT,
} from '../domain/schemas';

const MAX_RAW_FILE_BYTES = 5 * 1024 * 1024; // 5 MB raw upload cap
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

/**
 * Verifies image magic bytes so spoofed non-image files (e.g. HTML/SVG renamed to .jpg)
 * are rejected before rendering or compression.
 */
export async function verifyImageMagicBytes(
  file: File
): Promise<'image/jpeg' | 'image/png' | 'image/webp'> {
  const headerBuffer = await file.slice(0, 12).arrayBuffer();
  const bytes = new Uint8Array(headerBuffer);

  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }

  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }

  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }

  throw new Error(
    `"${file.name}" is not a valid JPEG, PNG, or WebP image file.`
  );
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () =>
      reject(new Error(`Unable to read "${file.name}". Please try again.`));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(new Error('Selected image appears corrupted or unreadable.'));
    img.src = src;
  });
}

function sanitizeFileName(rawName: string): string {
  const cleaned = rawName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 100);
  return cleaned || 'evidence-photo.jpg';
}

export async function processEvidenceFile(
  file: File
): Promise<ComplaintAttachment> {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error(
      `"${file.name}" has an unsupported format. Upload JPEG, PNG, or WebP images only.`
    );
  }

  if (file.size === 0) {
    throw new Error(`"${file.name}" is empty.`);
  }

  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new Error(
      `"${file.name}" exceeds the 5 MB upload limit. Choose a smaller photo.`
    );
  }

  await verifyImageMagicBytes(file);

  const rawDataUrl = await readAsDataUrl(file);
  const img = await loadImageElement(rawDataUrl);

  const maxDimension = 960;
  let targetWidth = img.width || 640;
  let targetHeight = img.height || 480;

  if (targetWidth > maxDimension || targetHeight > maxDimension) {
    const ratio = Math.min(
      maxDimension / targetWidth,
      maxDimension / targetHeight
    );
    targetWidth = Math.max(1, Math.round(targetWidth * ratio));
    targetHeight = Math.max(1, Math.round(targetHeight * ratio));
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Image processing is unavailable in this browser.');
  }

  // Paint neutral white backing before JPEG encoding (for transparent PNGs)
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  let quality = 0.78;
  let outputDataUrl = canvas.toDataURL('image/jpeg', quality);
  let outputMime: 'image/jpeg' | 'image/png' | 'image/webp' = 'image/jpeg';

  // Progressively tighten quality if needed to stay under 85KB safety ceiling
  while (outputDataUrl.length > MAX_ATTACHMENT_DATA_URL_CHARS - 5_000 && quality > 0.35) {
    quality = Number((quality - 0.1).toFixed(2));
    outputDataUrl = canvas.toDataURL('image/jpeg', quality);
  }

  // Fallback scale-down if still oversized
  if (outputDataUrl.length > MAX_ATTACHMENT_DATA_URL_CHARS) {
    canvas.width = Math.max(1, Math.round(targetWidth * 0.65));
    canvas.height = Math.max(1, Math.round(targetHeight * 0.65));
    const smallCtx = canvas.getContext('2d');
    if (smallCtx) {
      smallCtx.fillStyle = '#FFFFFF';
      smallCtx.fillRect(0, 0, canvas.width, canvas.height);
      smallCtx.drawImage(img, 0, 0, canvas.width, canvas.height);
      outputDataUrl = canvas.toDataURL('image/jpeg', 0.62);
      targetWidth = canvas.width;
      targetHeight = canvas.height;
    }
  }

  if (outputDataUrl.length > MAX_ATTACHMENT_DATA_URL_CHARS) {
    throw new Error(
      `"${file.name}" is still too large after optimization. Please upload a simpler photo.`
    );
  }

  const sizeKb = Math.max(1, Math.round((outputDataUrl.length * 3) / 4 / 1024));
  const id = `att-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 7)}`;

  return {
    id,
    name: sanitizeFileName(file.name),
    mimeType: outputMime,
    sizeKb,
    width: targetWidth,
    height: targetHeight,
    dataUrl: outputDataUrl,
  };
}

export async function processEvidenceFiles(
  files: FileList | File[],
  existingCount: number
): Promise<{
  accepted: ComplaintAttachment[];
  errors: string[];
}> {
  const list = Array.from(files);
  const remainingSlots = Math.max(0, MAX_ATTACHMENTS_PER_COMPLAINT - existingCount);

  if (remainingSlots === 0) {
    return {
      accepted: [],
      errors: [
        `Maximum of ${MAX_ATTACHMENTS_PER_COMPLAINT} photos reached. Remove an existing photo to add another.`,
      ],
    };
  }

  const errors: string[] = [];
  const toProcess = list.slice(0, remainingSlots);
  if (list.length > remainingSlots) {
    errors.push(
      `Only ${remainingSlots} more photo${remainingSlots === 1 ? '' : 's'} can be attached (limit ${MAX_ATTACHMENTS_PER_COMPLAINT}).`
    );
  }

  const accepted: ComplaintAttachment[] = [];
  for (const file of toProcess) {
    try {
      const processed = await processEvidenceFile(file);
      accepted.push(processed);
    } catch (err) {
      errors.push(
        err instanceof Error ? err.message : `Failed to process "${file.name}".`
      );
    }
  }

  return { accepted, errors };
}
