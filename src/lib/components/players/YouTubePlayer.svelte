<script lang="ts">
  import { onMount } from 'svelte';
  import type { QueueItem } from '$lib/types';

  interface Props {
    item: QueueItem;
    autoplay: boolean;
    onEnded: () => void;
  }

  let { item, autoplay, onEnded }: Props = $props();
  let container: HTMLDivElement;
  let player: YT.Player | undefined;

  onMount(() => {
    let cancelled = false;

    loadYouTubeApi().then(() => {
      if (cancelled || !window.YT || !item.providerId) return;

      player = new window.YT.Player(container, {
        videoId: item.providerId,
        width: '100%',
        height: '100%',
        playerVars: {
          autoplay: autoplay ? 1 : 0,
          playsinline: 1,
          rel: 0,
          origin: window.location.origin
        },
        events: {
          onReady: (event) => {
            if (autoplay) event.target.playVideo();
          },
          onStateChange: (event) => {
            if (event.data === window.YT?.PlayerState.ENDED) {
              onEnded();
            }
          }
        }
      });
    });

    return () => {
      cancelled = true;
      player?.destroy();
    };
  });

  function loadYouTubeApi(): Promise<void> {
    if (window.YT?.Player) return Promise.resolve();

    return new Promise((resolve) => {
      const previousReady = window.onYouTubeIframeAPIReady;

      window.onYouTubeIframeAPIReady = () => {
        previousReady?.();
        resolve();
      };

      if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
        const script = document.createElement('script');
        script.src = 'https://www.youtube.com/iframe_api';
        document.head.append(script);
      }
    });
  }
</script>

<div class="player-shell aspect-{item.aspect}">
  <div bind:this={container} class="fill"></div>
</div>
