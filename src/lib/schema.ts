import { z } from 'zod';
import type { PlaylistInputItem, PlaylistParseResult } from './types';
import { normalizeItem } from './providers';

const inputItemSchema = z.object({
  url: z.string().trim().url(),
  title: z.string().trim().min(1).optional(),
  durationSeconds: z.number().positive().max(24 * 60 * 60).optional()
});

const playlistSchema = z.union([
  z.object({
    version: z.number().int().positive().optional(),
    items: z.array(inputItemSchema).min(1)
  }),
  z.array(inputItemSchema).min(1)
]);

export function parsePlaylistJson(source: string): PlaylistParseResult {
  let raw: unknown;

  try {
    raw = JSON.parse(source);
  } catch (error) {
    return {
      items: [],
      errors: [`Invalid JSON: ${error instanceof Error ? error.message : 'unknown parse error'}`]
    };
  }

  const parsed = playlistSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      items: [],
      errors: parsed.error.issues.map((issue) => `${issue.path.join('.') || 'root'}: ${issue.message}`)
    };
  }

  const inputItems: PlaylistInputItem[] = Array.isArray(parsed.data) ? parsed.data : parsed.data.items;
  const items = inputItems.map((item, index) => normalizeItem(item, index));
  const errors = items.flatMap((item, index) => (item.issue ? [`Item ${index + 1}: ${item.issue}`] : []));

  return { items, errors };
}
