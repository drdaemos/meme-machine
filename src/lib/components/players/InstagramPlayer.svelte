<script lang="ts">
  import { onMount, tick } from 'svelte';
  import type { QueueItem } from '$lib/types';

  interface Props {
    item: QueueItem;
  }

  let { item }: Props = $props();
  let host: HTMLDivElement;
  let ready = $state(false);

  onMount(() => {
    let cancelled = false;
    let timeout: number | undefined;
    let observer: MutationObserver | undefined;

    loadInstagramScript().then(async () => {
      await tick();
      if (cancelled) return;

      observer = new MutationObserver(() => {
        const iframe = host.querySelector('iframe');
        if (!iframe) return;

        iframe.addEventListener(
          'load',
          () => {
            window.setTimeout(() => {
              if (!cancelled) ready = true;
            }, 180);
          },
          { once: true }
        );
      });

      observer.observe(host, { childList: true, subtree: true });
      processInstagramEmbeds();

      // Instagram does not always surface an iframe load signal reliably.
      timeout = window.setTimeout(() => {
        if (!cancelled) ready = true;
      }, 2600);
    });

    return () => {
      cancelled = true;
      observer?.disconnect();
      window.clearTimeout(timeout);
    };
  });

  function loadInstagramScript(): Promise<void> {
    if (document.querySelector('script[src="https://www.instagram.com/embed.js"]')) {
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      const script = document.createElement('script');
      script.async = true;
      script.src = 'https://www.instagram.com/embed.js';
      script.onload = () => resolve();
      document.body.append(script);
    });
  }

  function processInstagramEmbeds() {
    const withInstagram = window as Window & {
      instgrm?: { Embeds?: { process?: () => void } };
    };

    withInstagram.instgrm?.Embeds?.process?.();
  }
</script>

<div class="player-shell aspect-{item.aspect}">
  {#if !ready}
    <div class="instagram-mask">Loading Instagram</div>
  {/if}
  <div bind:this={host} class:ready class="instagram-embed">
    <blockquote
      class="instagram-media"
      data-instgrm-permalink={item.mediaUrl}
      data-instgrm-version="14"
    >
      <a href={item.mediaUrl}>Instagram</a>
    </blockquote>
  </div>
</div>
