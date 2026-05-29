import type { Aspect, PlaylistInputItem, Provider, QueueItem } from './types';

const IMAGE_EXTENSIONS = new Set(['.gif', '.webp', '.avif', '.apng', '.png', '.jpg', '.jpeg']);
const VIDEO_EXTENSIONS = new Set(['.mp4', '.webm', '.ogg', '.mov', '.m4v']);

export function normalizeItem(item: PlaylistInputItem, index: number): QueueItem {
  const parsed = parseUrl(item.url);

  return {
    ...item,
    id: `${index}-${hashUrl(item.url)}`,
    provider: parsed.provider,
    providerId: parsed.providerId,
    embedUrl: parsed.embedUrl,
    mediaUrl: parsed.mediaUrl,
    aspect: parsed.aspect,
    canDetectEnd: parsed.canDetectEnd,
    issue: parsed.issue
  };
}

function parseUrl(rawUrl: string): Omit<QueueItem, keyof PlaylistInputItem | 'id'> {
  const url = new URL(rawUrl);
  const host = url.hostname.replace(/^www\./, '').toLowerCase();
  const extension = extensionOf(url.pathname);

  if (host === 'youtu.be' || host.endsWith('youtube.com') || host.endsWith('youtube-nocookie.com')) {
    return parseYouTube(url);
  }

  if (host.endsWith('tiktok.com')) {
    return parseTikTok(url);
  }

  if (host.endsWith('instagram.com')) {
    return parseInstagram(url);
  }

  if (host.endsWith('vimeo.com')) {
    return parseVimeo(url);
  }

  if (host.endsWith('giphy.com')) {
    return parseGiphy(url);
  }

  if (IMAGE_EXTENSIONS.has(extension)) {
    return direct('image', rawUrl, 'wide', false);
  }

  if (VIDEO_EXTENSIONS.has(extension)) {
    return direct('directVideo', rawUrl, 'wide', true);
  }

  return {
    provider: 'unknown',
    aspect: 'wide',
    canDetectEnd: false,
    issue: 'Unsupported URL. Add a direct media file or a supported provider URL.'
  };
}

function parseYouTube(url: URL): Omit<QueueItem, keyof PlaylistInputItem | 'id'> {
  const host = url.hostname.replace(/^www\./, '').toLowerCase();
  const segments = cleanSegments(url.pathname);
  let providerId: string | undefined;

  if (host === 'youtu.be') {
    providerId = segments[0];
  } else if (segments[0] === 'watch') {
    providerId = url.searchParams.get('v') ?? undefined;
  } else if (['embed', 'shorts', 'live'].includes(segments[0])) {
    providerId = segments[1];
  }

  if (!providerId || !/^[\w-]{11}$/.test(providerId)) {
    return unsupported('youtube', 'Could not find a valid YouTube video id.');
  }

  return {
    provider: 'youtube',
    providerId,
    embedUrl: `https://www.youtube.com/embed/${providerId}`,
    aspect: segments[0] === 'shorts' ? 'vertical' : 'wide',
    canDetectEnd: true
  };
}

function parseTikTok(url: URL): Omit<QueueItem, keyof PlaylistInputItem | 'id'> {
  const match = url.pathname.match(/\/(?:@[^/]+\/video|player\/v1|embed\/v2)\/(\d+)/);

  if (!match?.[1]) {
    return unsupported('tiktok', 'TikTok short links must be expanded before uploading.');
  }

  const providerId = match[1];

  return {
    provider: 'tiktok',
    providerId,
    embedUrl: `https://www.tiktok.com/player/v1/${providerId}?autoplay=1&controls=1&rel=0`,
    aspect: 'vertical',
    canDetectEnd: true
  };
}

function parseInstagram(url: URL): Omit<QueueItem, keyof PlaylistInputItem | 'id'> {
  const segments = cleanSegments(url.pathname);

  if (!['p', 'reel', 'tv'].includes(segments[0]) || !segments[1]) {
    return unsupported('instagram', 'Only Instagram post, reel, and tv URLs are supported.');
  }

  return {
    provider: 'instagram',
    providerId: segments[1],
    mediaUrl: canonicalInstagramUrl(url),
    aspect: segments[0] === 'reel' ? 'vertical' : 'square',
    canDetectEnd: false
  };
}

function parseVimeo(url: URL): Omit<QueueItem, keyof PlaylistInputItem | 'id'> {
  const segments = cleanSegments(url.pathname);
  const providerId = segments.find((segment) => /^\d+$/.test(segment));

  if (!providerId) {
    return unsupported('vimeo', 'Could not find a valid Vimeo video id.');
  }

  return {
    provider: 'vimeo',
    providerId,
    embedUrl: `https://player.vimeo.com/video/${providerId}?autoplay=1`,
    aspect: 'wide',
    canDetectEnd: false
  };
}

function parseGiphy(url: URL): Omit<QueueItem, keyof PlaylistInputItem | 'id'> {
  const segments = cleanSegments(url.pathname);
  const mediaIndex = segments.indexOf('media');
  const embedIndex = segments.indexOf('embed');

  const providerId =
    embedIndex >= 0
      ? segments[embedIndex + 1]
      : mediaIndex >= 0
        ? segments[mediaIndex + 1]
        : segments.at(-1)?.split('-').at(-1);

  if (!providerId) {
    return unsupported('giphy', 'Could not find a valid GIPHY id.');
  }

  return {
    provider: 'giphy',
    providerId,
    embedUrl: `https://giphy.com/embed/${providerId}`,
    aspect: 'square',
    canDetectEnd: false
  };
}

function direct(
  provider: Provider,
  mediaUrl: string,
  aspect: Aspect,
  canDetectEnd: boolean
): Omit<QueueItem, keyof PlaylistInputItem | 'id'> {
  return {
    provider,
    mediaUrl,
    aspect,
    canDetectEnd
  };
}

function unsupported(
  provider: Provider,
  issue: string
): Omit<QueueItem, keyof PlaylistInputItem | 'id'> {
  return {
    provider,
    aspect: 'wide',
    canDetectEnd: false,
    issue
  };
}

function cleanSegments(pathname: string): string[] {
  return pathname.split('/').filter(Boolean);
}

function extensionOf(pathname: string): string {
  const segment = pathname.split('/').at(-1) ?? '';
  const match = segment.toLowerCase().match(/\.[a-z0-9]+$/);
  return match?.[0] ?? '';
}

function canonicalInstagramUrl(url: URL): string {
  const segments = cleanSegments(url.pathname);
  return `https://www.instagram.com/${segments[0]}/${segments[1]}/`;
}

function hashUrl(url: string): string {
  let hash = 0;
  for (let index = 0; index < url.length; index += 1) {
    hash = (hash << 5) - hash + url.charCodeAt(index);
    hash |= 0;
  }
  return Math.abs(hash).toString(36);
}
