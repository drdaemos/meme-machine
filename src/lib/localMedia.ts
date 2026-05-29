import type { QueueItem } from './types';

const SUPPORTED_IMAGE_TYPES = new Set(['image/gif', 'image/webp', 'image/avif', 'image/png', 'image/jpeg']);
const SUPPORTED_VIDEO_TYPES = new Set(['video/mp4', 'video/webm', 'video/ogg', 'video/quicktime']);

export async function filesToQueueItems(files: File[]): Promise<{ items: QueueItem[]; errors: string[] }> {
  const items: QueueItem[] = [];
  const errors: string[] = [];

  for (const file of files) {
    const kind = getSupportedKind(file);

    if (!kind) {
      errors.push(`${file.name}: unsupported file type (${file.type || 'unknown'}).`);
      continue;
    }

    const objectUrl = URL.createObjectURL(file);
    const aspect = await detectAspect(objectUrl, kind);

    items.push({
      id: `local-${crypto.randomUUID()}`,
      url: objectUrl,
      mediaUrl: objectUrl,
      objectUrl,
      file,
      mimeType: file.type,
      fileName: file.name,
      title: file.name,
      provider: kind === 'video' ? 'directVideo' : 'image',
      aspect,
      canDetectEnd: kind === 'video'
    });
  }

  return { items, errors };
}

async function detectAspect(objectUrl: string, kind: 'image' | 'video'): Promise<QueueItem['aspect']> {
  const dimensions = kind === 'video' ? await readVideoDimensions(objectUrl) : await readImageDimensions(objectUrl);

  if (!dimensions) return 'wide';

  const ratio = dimensions.width / dimensions.height;

  if (ratio > 1.2) return 'wide';
  if (ratio < 0.85) return 'vertical';
  return 'square';
}

function readVideoDimensions(objectUrl: string): Promise<{ width: number; height: number } | undefined> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    const timeout = window.setTimeout(() => resolve(undefined), 1500);

    video.preload = 'metadata';
    video.muted = true;

    video.onloadedmetadata = () => {
      window.clearTimeout(timeout);
      resolve(
        video.videoWidth && video.videoHeight
          ? { width: video.videoWidth, height: video.videoHeight }
          : undefined
      );
    };

    video.onerror = () => {
      window.clearTimeout(timeout);
      resolve(undefined);
    };

    video.src = objectUrl;
  });
}

function readImageDimensions(objectUrl: string): Promise<{ width: number; height: number } | undefined> {
  return new Promise((resolve) => {
    const image = new Image();
    const timeout = window.setTimeout(() => resolve(undefined), 1500);

    image.onload = () => {
      window.clearTimeout(timeout);
      resolve(
        image.naturalWidth && image.naturalHeight
          ? { width: image.naturalWidth, height: image.naturalHeight }
          : undefined
      );
    };

    image.onerror = () => {
      window.clearTimeout(timeout);
      resolve(undefined);
    };

    image.src = objectUrl;
  });
}

export function revokeQueueObjectUrls(items: QueueItem[]): void {
  for (const item of items) {
    if (item.objectUrl) {
      URL.revokeObjectURL(item.objectUrl);
    }
  }
}

function getSupportedKind(file: File): 'image' | 'video' | undefined {
  if (SUPPORTED_IMAGE_TYPES.has(file.type)) return 'image';
  if (SUPPORTED_VIDEO_TYPES.has(file.type)) return 'video';

  const lowerName = file.name.toLowerCase();

  if (/\.(gif|webp|avif|png|jpe?g)$/.test(lowerName)) return 'image';
  if (/\.(mp4|webm|ogv|ogg|mov|m4v)$/.test(lowerName)) return 'video';

  return undefined;
}
