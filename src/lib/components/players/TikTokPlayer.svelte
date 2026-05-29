<script lang="ts">
  import { onMount } from 'svelte';
  import type { QueueItem } from '$lib/types';

  interface Props {
    item: QueueItem;
    autoplay: boolean;
    onEnded: () => void;
  }

  let { item, autoplay, onEnded }: Props = $props();
  let iframe: HTMLIFrameElement;

  const src = $derived(
    item.providerId
      ? `https://www.tiktok.com/player/v1/${item.providerId}?autoplay=${autoplay ? 1 : 0}&controls=1&rel=0`
      : item.embedUrl
  );

  onMount(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!event.origin.endsWith('tiktok.com') || typeof event.data !== 'object' || event.data === null) {
        return;
      }

      const data = event.data as { 'x-tiktok-player'?: boolean; type?: string; value?: unknown };

      if (data['x-tiktok-player'] && data.type?.trim() === 'onStateChange' && data.value === 0) {
        onEnded();
      }
    };

    window.addEventListener('message', handleMessage);

    if (autoplay) {
      iframe.addEventListener(
        'load',
        () => {
          iframe.contentWindow?.postMessage({ type: 'play', value: undefined, 'x-tiktok-player': true }, '*');
        },
        { once: true }
      );
    }

    return () => window.removeEventListener('message', handleMessage);
  });
</script>

<div class="player-shell aspect-vertical">
  <iframe
    bind:this={iframe}
    title={item.title ?? 'TikTok video'}
    src={src}
    allow="autoplay; encrypted-media; fullscreen"
  ></iframe>
</div>
