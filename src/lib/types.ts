export type Provider =
  | 'youtube'
  | 'tiktok'
  | 'instagram'
  | 'vimeo'
  | 'giphy'
  | 'image'
  | 'directVideo'
  | 'unknown';

export type Aspect = 'wide' | 'vertical' | 'square';

export interface PlaylistInputItem {
  url: string;
  title?: string;
  durationSeconds?: number;
}

export interface QueueItem extends PlaylistInputItem {
  id: string;
  provider: Provider;
  providerId?: string;
  embedUrl?: string;
  mediaUrl?: string;
  aspect: Aspect;
  canDetectEnd: boolean;
  issue?: string;
  objectUrl?: string;
  file?: File;
  mimeType?: string;
  fileName?: string;
}

export interface PlaylistParseResult {
  items: QueueItem[];
  errors: string[];
}
