<script lang="ts">
  import type { QueueItem } from '$lib/types';
  import DirectVideoPlayer from './players/DirectVideoPlayer.svelte';
  import IframePlayer from './players/IframePlayer.svelte';
  import ImagePlayer from './players/ImagePlayer.svelte';
  import InstagramPlayer from './players/InstagramPlayer.svelte';
  import TikTokPlayer from './players/TikTokPlayer.svelte';
  import UnsupportedPlayer from './players/UnsupportedPlayer.svelte';
  import YouTubePlayer from './players/YouTubePlayer.svelte';

  interface Props {
    item?: QueueItem;
    autoplay: boolean;
    onEnded: () => void;
  }

  let { item, autoplay, onEnded }: Props = $props();

  $effect(() => {
    if (!item || item.canDetectEnd || !autoplay || !item.durationSeconds) return;

    const timeout = window.setTimeout(onEnded, item.durationSeconds * 1000);
    return () => window.clearTimeout(timeout);
  });
</script>

{#if !item}
  <div class="player-shell aspect-wide empty-state">
    <span>No media loaded</span>
  </div>
{:else if item.issue}
  <UnsupportedPlayer {item} />
{:else if item.provider === 'youtube'}
  <YouTubePlayer {item} {autoplay} {onEnded} />
{:else if item.provider === 'tiktok'}
  <TikTokPlayer {item} {autoplay} {onEnded} />
{:else if item.provider === 'instagram'}
  <InstagramPlayer {item} />
{:else if item.provider === 'directVideo'}
  <DirectVideoPlayer {item} {autoplay} {onEnded} />
{:else if item.provider === 'image'}
  <ImagePlayer {item} />
{:else if item.provider === 'giphy' || item.provider === 'vimeo'}
  <IframePlayer {item} />
{:else}
  <UnsupportedPlayer {item} />
{/if}
